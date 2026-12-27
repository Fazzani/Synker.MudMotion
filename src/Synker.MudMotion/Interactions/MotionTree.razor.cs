using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>Where a dragged item goes.</summary>
/// <param name="Item">Item that moves.</param>
/// <param name="Parent">New parent, or the default value at the top level.</param>
/// <param name="Before">Item that will follow it, among the children of <paramref name="Parent"/>. The default value puts it last.</param>
public sealed record MotionTreeMove<TItem>(TItem Item, TItem? Parent, TItem? Before)
    where TItem : class;

/// <summary>Shows nested items with expandable branches and pointer and keyboard reordering.</summary>
public partial class MotionTree<TItem>
    where TItem : class
{
    /// <summary>Items of the top level.</summary>
    [Parameter, EditorRequired]
    public IReadOnlyList<TItem> Items { get; set; } = [];

    /// <summary>Children of an item, in order.</summary>
    [Parameter, EditorRequired]
    public Func<TItem, IReadOnlyList<TItem>> ChildrenOf { get; set; } = default!;

    /// <summary>Identity of an item, stable between two renders.</summary>
    [Parameter, EditorRequired]
    public Func<TItem, object> KeyOf { get; set; } = default!;

    /// <summary>Says whether the branch of an item is open.</summary>
    [Parameter, EditorRequired]
    public Func<TItem, bool> IsExpanded { get; set; } = default!;

    /// <summary>Raised with an item whose branch must open or close.</summary>
    [Parameter]
    public EventCallback<TItem> OnToggle { get; set; }

    /// <summary>Raised when an item was dropped, or moved with the keyboard. The tree only changes when <see cref="Items"/> does.</summary>
    [Parameter]
    public EventCallback<MotionTreeMove<TItem>> OnMove { get; set; }

    /// <summary>Accessible name of the tree.</summary>
    [Parameter, EditorRequired]
    public string Label { get; set; } = "";

    /// <summary>Accessible name of the button that opens or closes the branch of an item.</summary>
    [Parameter, EditorRequired]
    public Func<TItem, string> ToggleLabel { get; set; } = default!;

    /// <summary>What to announce once an item moved with the keyboard.</summary>
    [Parameter]
    public Func<TItem, string>? MovedText { get; set; }

    /// <summary>Content of the row of an item, next to the button that opens its branch.</summary>
    [Parameter, EditorRequired]
    public RenderFragment<TItem> Row { get; set; } = default!;

    /// <summary>CSS classes added to the tree.</summary>
    [Parameter]
    public string? Class { get; set; }

    private readonly MotionModule _module = new("motiontree.js");
    private readonly string _id = $"tree-{Guid.NewGuid():N}";
    private readonly Dictionary<int, TItem> _items = [];
    private Dictionary<object, int> _ids = [];
    private DotNetObjectReference<MotionTree>? _events;
    private int _nextId;
    private int _movesInProgress;

    protected override void OnParametersSet()
    {
        // A move can render the old branch without the item before its new branch opens.
        if (_movesInProgress == 0) _ids = _items.ToDictionary(pair => KeyOf(pair.Value), pair => pair.Key);
        _items.Clear();
    }

    private sealed record Node(TItem Item, int Id, int Depth, bool Expanded, RenderFragment? Children);

    private RenderFragment Branch(IReadOnlyList<TItem> items, RenderFragment<Node> template, int depth = 0) => builder =>
    {
        foreach (var item in items)
        {
            var key = KeyOf(item);
            if (!_ids.TryGetValue(key, out var id)) _ids[key] = id = ++_nextId;
            _items[id] = item;
            var children = ChildrenOf(item);
            template(new(item, id, depth, IsExpanded(item),
                children.Count == 0 ? null : Branch(children, template, depth + 1)))(builder);
        }
    };

    private Task OpenAsync(int id) => _items.TryGetValue(id, out var item) && !IsExpanded(item)
        ? OnToggle.InvokeAsync(item) : Task.CompletedTask;

    private async Task<string?> MoveAsync(int id, int? parentId, int? beforeId, bool keyboard)
    {
        if (!_items.TryGetValue(id, out var item)) return null;
        var parent = parentId is int p ? _items.GetValueOrDefault(p) : null;
        var before = beforeId is int b ? _items.GetValueOrDefault(b) : null;
        if (parentId.HasValue && parent is null || beforeId.HasValue && before is null) return null;

        _movesInProgress++;
        try
        {
            await OnMove.InvokeAsync(new(item, parent, before));
            if (parentId is int target && _items.TryGetValue(target, out var current) && !IsExpanded(current)
                && ChildrenOf(current).Any(child => Equals(KeyOf(child), KeyOf(item))))
            {
                await OnToggle.InvokeAsync(current);
            }
            return keyboard ? MovedText?.Invoke(_items.GetValueOrDefault(id, item)) : null;
        }
        finally
        {
            _movesInProgress--;
        }
    }

    protected override Task OnAfterRenderAsync(bool firstRender)
    {
        if (!firstRender) return Task.CompletedTask;
        _events = DotNetObjectReference.Create(new MotionTree(OpenAsync, MoveAsync));
        return _module.InvokeAsync(JS, "attach", _id, _events);
    }

    async ValueTask IAsyncDisposable.DisposeAsync()
    {
        if (_events is not null)
        {
            await _module.InvokeAsync(JS, "dispose", _id);
            _events.Dispose();
        }
        await _module.DisposeAsync();
    }
}

internal sealed class MotionTree(Func<int, Task> open, Func<int, int?, int?, bool, Task<string?>> move)
{
    /// <summary>Opens a collapsed drop target.</summary>
    [JSInvokable]
    public Task OpenAsync(int id) => open(id);

    /// <summary>Requests a move and returns the keyboard announcement.</summary>
    [JSInvokable]
    public Task<string?> MoveAsync(int id, int? parent, int? before, bool keyboard) => move(id, parent, before, keyboard);
}

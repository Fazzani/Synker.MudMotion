using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>Scrollable columns with pointer and keyboard movement between them.</summary>
public partial class MotionBoard<TItem>
{
    /// <summary>Additional CSS classes for the board.</summary>
    [Parameter] public string? Class { get; set; }

    /// <summary>Accessible name of the board. The column headings are used when omitted.</summary>
    [Parameter] public string? Label { get; set; }

    /// <summary>Column headings in display order.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<string> Columns { get; set; } = [];

    /// <summary>Cards in a column, in display order.</summary>
    [Parameter, EditorRequired] public Func<int, IReadOnlyList<TItem>> ItemsOf { get; set; } = default!;

    /// <summary>Total count for a column that shows only some of its cards.</summary>
    [Parameter] public Func<int, int>? TotalOf { get; set; }

    /// <summary>Unique key retained when the card moves.</summary>
    [Parameter, EditorRequired] public Func<TItem, string> KeyOf { get; set; } = default!;

    /// <summary>Accessible card name.</summary>
    [Parameter, EditorRequired] public Func<TItem, string> LabelOf { get; set; } = default!;

    /// <summary>Whether the user can move the card.</summary>
    [Parameter, EditorRequired] public Func<TItem, bool> CanMove { get; set; } = default!;

    /// <summary>Contents of each card.</summary>
    [Parameter, EditorRequired] public RenderFragment<TItem> Card { get; set; } = default!;

    /// <summary>Optional content after the cards of a column.</summary>
    [Parameter] public RenderFragment<int>? ColumnFooter { get; set; }

    /// <summary>Raised with the card and destination column index.</summary>
    [Parameter] public EventCallback<(TItem Item, int Column)> OnMove { get; set; }

    private readonly MotionModule _module = new("motionboard.js");
    private readonly string _id = $"board-{Guid.NewGuid():N}";
    private DotNetObjectReference<MotionBoard>? _events;

    private async Task MoveAsync(string key, int column)
    {
        if (column < 0 || column >= Columns.Count) return;
        for (var index = 0; index < Columns.Count; index++)
        {
            foreach (var item in ItemsOf(index))
            {
                if (KeyOf(item) != key) continue;
                if (column == index || !CanMove(item)) return;
                await OnMove.InvokeAsync((item, column));
                await _module.InvokeAsync(JS, "focusCard", _id, key);
                return;
            }
        }
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (firstRender)
        {
            _events = DotNetObjectReference.Create(new MotionBoard(MoveAsync));
            await _module.InvokeAsync(JS, "attach", _id, _events);
        }
    }

    async ValueTask IAsyncDisposable.DisposeAsync()
    {
        if (_events is not null) await _module.InvokeAsync(JS, "dispose", _id);
        await _module.DisposeAsync();
        _events?.Dispose();
    }
}

internal sealed class MotionBoard(Func<string, int, Task> move)
{
    [JSInvokable]
    public Task Move(string key, int column) => move(key, column);
}

using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;
using MudBlazor;
using static Synker.MudMotion.MotionLanguage;

namespace Synker.MudMotion;

/// <summary>Shows one level at a time. A deeper level comes from the end side, the previous one comes back from the start side.</summary>
public partial class MotionDrill<TValue>
{
    /// <summary>Level to show. The host changes it when a row is chosen.</summary>
    [Parameter, EditorRequired] public TValue Value { get; set; } = default!;
    /// <summary>How deep the level is, zero for the first one. It gives the direction of the motion.</summary>
    [Parameter, EditorRequired] public int Depth { get; set; }
    /// <summary>Content of a level. It must only depend on the value it receives, since a level still leaving is rendered with its own.</summary>
    [Parameter, EditorRequired] public RenderFragment<TValue> ChildContent { get; set; } = _ => _ => { };
    /// <summary>Title of a level below the first one, shown next to the back button. Return null to draw your own header.</summary>
    [Parameter] public Func<TValue, string?>? Title { get; set; }
    /// <summary>Raised by the back button and by Escape below the first level. The host then sets the previous level.</summary>
    [Parameter] public EventCallback OnBack { get; set; }
    /// <summary>Accessible name and tooltip of the back button.</summary>
    [Parameter] public string BackLabel { get; set; } = T("Back", "Retour");
    /// <summary>SVG icon of the back button.</summary>
    [Parameter] public string BackIcon { get; set; } = Icons.Material.Rounded.ArrowBack;
    /// <summary>Heading level of the title, from 1 to 6.</summary>
    [Parameter] public int HeadingLevel { get; set; } = 3;
    /// <summary>Length of the motion, clamped to 0–1000 milliseconds.</summary>
    [Parameter] public int DurationMs { get; set; } = 280;
    /// <summary>CSS classes added to the container.</summary>
    [Parameter] public string? Class { get; set; }

    private sealed class Level(TValue value, int depth, string? enter)
    {
        public TValue Value { get; } = value;
        public int Depth { get; } = depth;
        public string? Enter { get; } = enter;
        public string? Exit { get; set; }
    }

    private sealed class Back(MotionDrill<TValue> owner)
    {
        [JSInvokable]
        public Task BackAsync() => owner.InvokeAsync(() => owner.Depth > 0 ? owner.OnBack.InvokeAsync() : Task.CompletedTask);
    }

    private readonly MotionModule _module = new("drill.js");
    private readonly string _id = $"drill-{Guid.NewGuid():N}";
    private readonly List<Level> _levels = [];
    private DotNetObjectReference<Back>? _back;
    private Level? _current;
    private int _revision;

    private int Duration => EffectsEnabled ? Math.Clamp(DurationMs, 0, 1000) : 0;

    protected override void OnParametersSet()
    {
        if (_current is not null && _current.Depth == Depth && EqualityComparer<TValue>.Default.Equals(_current.Value, Value)) return;
        if (_current is null || Duration == 0)
        {
            _levels.Clear();
            _levels.Add(_current = new(Value, Depth, null));
            return;
        }

        var (deeper, left) = (Depth >= _current.Depth, _current);
        // Going back to a level that is still leaving reverses it from where it stands.
        var next = _levels.Find(level => level != left && level.Depth == Depth && EqualityComparer<TValue>.Default.Equals(level.Value, Value));
        if (next is null) next = new(Value, Depth, deeper ? "end" : "start");
        else next.Exit = null;
        left.Exit = deeper ? "start" : "end";
        _levels.RemoveAll(level => level != left && level != next);
        if (!_levels.Contains(next)) _levels.Add(next);
        _current = next;
        _ = SettleAsync(++_revision);
    }

    private async Task SettleAsync(int revision)
    {
        await Task.Delay(Duration);
        if (revision != _revision) return;
        _levels.RemoveAll(level => level != _current);
        StateHasChanged();
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (firstRender) await _module.InvokeAsync(JS, "attach", _id, _back = DotNetObjectReference.Create(new Back(this)));
    }

    async ValueTask IAsyncDisposable.DisposeAsync()
    {
        _revision++;
        await _module.ReleaseAsync(JS, "dispose", _id);
        await _module.DisposeAsync();
        _back?.Dispose();
    }
}

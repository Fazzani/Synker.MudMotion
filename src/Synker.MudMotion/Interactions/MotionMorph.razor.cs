using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>Opens a button into its panel. A <see cref="MotionPart"/> found in both travels from one to the other.</summary>
public partial class MotionMorph
{
    /// <summary>Shows the panel. A change during the motion reverses it from its current state.</summary>
    [Parameter] public bool Open { get; set; }
    /// <summary>Raised when the trigger, Escape or a press outside opens or closes the panel.</summary>
    [Parameter] public EventCallback<bool> OpenChanged { get; set; }
    /// <summary>Accessible name of the panel.</summary>
    [Parameter, EditorRequired] public string Label { get; set; } = "";
    /// <summary>Accessible name of the button, when its content is only an icon.</summary>
    [Parameter] public string? TriggerLabel { get; set; }
    /// <summary>Id of the button, for a host that gives it the focus.</summary>
    [Parameter] public string? TriggerId { get; set; }
    /// <summary>Letter that presses the button with Ctrl, from anywhere in the page. Closing then gives the focus back to where it was.</summary>
    [Parameter] public string? Shortcut { get; set; }
    /// <summary>Content of the button.</summary>
    [Parameter, EditorRequired] public RenderFragment Trigger { get; set; } = default!;
    /// <summary>Content of the panel.</summary>
    [Parameter, EditorRequired] public RenderFragment ChildContent { get; set; } = default!;
    /// <summary>Aligns the panel with the end edge of the button instead of its start edge.</summary>
    [Parameter] public bool AlignEnd { get; set; }
    /// <summary>CSS classes added to the wrapper.</summary>
    [Parameter] public string? Class { get; set; }

    private readonly MotionModule _module = new("morph.js");
    private readonly string _id = $"morph-{Guid.NewGuid():N}";
    private DotNetObjectReference<Dismissal>? _dismissal;
    private (bool Open, bool AlignEnd, bool Effects)? _applied;
    private bool? _previousOpen;
    private ElementReference _trigger;
    private bool _open;
    private bool _mounted;
    private int _revision;

    private string? Tip => Shortcut is null ? TriggerLabel : $"{TriggerLabel} (Ctrl + {Shortcut})";

    protected override void OnParametersSet()
    {
        if (_previousOpen != Open || OpenChanged.HasDelegate) _open = Open;
        _previousOpen = Open;
        _mounted |= _open;
    }

    private Task ToggleAsync()
    {
        if (OpenChanged.HasDelegate) return OpenChanged.InvokeAsync(!_open);
        _open = !_open;
        _mounted |= _open;
        return Task.CompletedTask;
    }

    /// <summary>The button keeps the focus until the script of the panel runs: Escape must already close it.</summary>
    private Task EscapeAsync(KeyboardEventArgs key) => key.Key == "Escape" && _open ? ToggleAsync() : Task.CompletedTask;

    private sealed class Dismissal(MotionMorph owner)
    {
        [JSInvokable]
        public Task CloseAsync() => owner.InvokeAsync(async () =>
        {
            if (!owner._open) return;
            await owner.ToggleAsync();
            owner.StateHasChanged();
        });
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (firstRender && Shortcut is not null) await _module.InvokeAsync(JS, "shortcut", _id, _trigger, Shortcut);
        var state = (_open, AlignEnd, EffectsEnabled);
        if (!_mounted || _applied == state) return;
        _applied = state;
        var revision = ++_revision;
        _dismissal ??= DotNetObjectReference.Create(new Dismissal(this));
        await _module.InvokeAsync(JS, "show", _id, _dismissal, _open, AlignEnd, EffectsEnabled);
        if (revision != _revision || _open) return;
        _mounted = false;
        _applied = null;
        StateHasChanged();
    }

    async ValueTask IAsyncDisposable.DisposeAsync()
    {
        _revision++;
        if (_dismissal is not null || Shortcut is not null) await _module.ReleaseAsync(JS, "dispose", _id);
        if (Shortcut is not null) await _module.ReleaseAsync(JS, "release", _id);
        _dismissal?.Dispose();
        await _module.DisposeAsync();
    }
}

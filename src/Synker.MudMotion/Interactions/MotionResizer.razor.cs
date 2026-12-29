using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>Resizes a panel at the inline start of its container.</summary>
public partial class MotionResizer
{
    /// <summary>Current panel width in pixels.</summary>
    [Parameter] public double Value { get; set; }
    /// <summary>Raised once when a drag ends or a keyboard command or double-click sets the width.</summary>
    [Parameter] public EventCallback<double> ValueChanged { get; set; }
    /// <summary>Whether the panel shows its compact content.</summary>
    [Parameter] public bool Collapsed { get; set; }
    /// <summary>Enables collapse by dragging past the minimum and expansion by dragging out.</summary>
    [Parameter] public EventCallback<bool> CollapsedChanged { get; set; }
    /// <summary>Width of the compact content in pixels.</summary>
    [Parameter] public double CollapsedSize { get; set; }
    /// <summary>Distance to drag past the minimum before collapsing, in pixels.</summary>
    [Parameter] public double CollapseThreshold { get; set; } = 60;
    /// <summary>Optional key paired with Control or Meta while the separator is visible.</summary>
    [Parameter] public string? Shortcut { get; set; }
    /// <summary>Smallest panel width in pixels.</summary>
    [Parameter] public double Min { get; set; } = 160;
    /// <summary>Largest panel width in pixels.</summary>
    [Parameter] public double Max { get; set; } = 420;
    /// <summary>Width in pixels restored by Enter or a double-click.</summary>
    [Parameter] public double Default { get; set; } = 200;
    /// <summary>Accessible name of the separator.</summary>
    [Parameter, EditorRequired] public string Label { get; set; } = "";
    /// <summary>CSS custom property on the parent element that controls the panel width.</summary>
    [Parameter] public string Variable { get; set; } = "--panel-size";
    /// <summary>CSS classes added to the separator.</summary>
    [Parameter] public string? Class { get; set; }

    [CascadingParameter(Name = "RightToLeft")] private bool RightToLeft { get; set; }

    private readonly MotionModule _module = new("motionresizer.js");
    private DotNetObjectReference<Resize>? _resize;
    private ElementReference _handle;
    private double? _resetFrom;

    private bool _wasCollapsed;
    private double Current => Collapsed ? CollapsedSize : Math.Clamp(Value, Min, Max);
    private static string Number(double value) => value.ToString(CultureInfo.InvariantCulture);
    private static string Pixels(double value) => Number(Math.Round(value, MidpointRounding.AwayFromZero));

    private Task SetAsync(double value) => Collapsed ? CollapsedChanged.InvokeAsync(false) : ValueChanged.InvokeAsync(Math.Clamp(value, Min, Max));

    private async Task GoToAsync(double limit)
    {
        if (Collapsed) await CollapsedChanged.InvokeAsync(false);
        await ValueChanged.InvokeAsync(limit);
    }

    private Task ResetAsync()
    {
        if (EffectsEnabled && !Collapsed) _resetFrom = Current;
        return SetAsync(Default);
    }

    private Task StepAsync(bool increase, bool shift) => SetAsync(Current + (increase ? 1 : -1) * (shift ? 40 : 10));

    private Task KeyDownAsync(KeyboardEventArgs key) => key.Key switch
    {
        "ArrowLeft" => StepAsync(RightToLeft, key.ShiftKey),
        "ArrowRight" => StepAsync(!RightToLeft, key.ShiftKey),
        "Home" => GoToAsync(Min),
        "End" => GoToAsync(Max),
        "Enter" => ResetAsync(),
        _ => Task.CompletedTask
    };

    private sealed class Resize(MotionResizer owner)
    {
        [JSInvokable]
        public Task ToggleAsync() => owner.InvokeAsync(() => owner.CollapsedChanged.InvokeAsync(!owner.Collapsed));

        [JSInvokable]
        public Task CommitAsync(double value) => owner.InvokeAsync(() => owner.SetAsync(value));

        [JSInvokable]
        public Task StepAsync(bool increase, bool shift) => owner.InvokeAsync(() => owner.StepAsync(increase, shift));
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (firstRender)
        {
            _wasCollapsed = Collapsed;
            _resize = DotNetObjectReference.Create(new Resize(this));
            await _module.InvokeAsync(JS, "attach", _handle.Id, _handle, _resize);
        }
        if (_wasCollapsed != Collapsed)
        {
            _wasCollapsed = Collapsed;
            await _module.InvokeAsync(JS, "align", _handle.Id);
        }
        if (_resetFrom is not { } from) return;
        _resetFrom = null;
        if (Current != from && Current == Math.Clamp(Default, Min, Max))
            await _module.InvokeAsync(JS, "animate", _handle.Id, from);
    }

    async ValueTask IAsyncDisposable.DisposeAsync()
    {
        if (_resize is not null) await _module.InvokeAsync(JS, "dispose", _handle.Id);
        _resize?.Dispose();
        await _module.DisposeAsync();
    }
}

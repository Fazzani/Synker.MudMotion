using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>A slider with a few named stops. Each stop attracts the thumb, which springs to the nearest one on release.</summary>
public partial class MotionMagneticSlider
{
    /// <summary>Visible and accessible name of the slider.</summary>
    [Parameter] public string Label { get; set; } = "Level";
    /// <summary>Names of the stops, from the lowest to the highest.</summary>
    [Parameter] public string[] Stops { get; set; } = [];
    /// <summary>Zero-based position of the selected stop.</summary>
    [Parameter] public int Value { get; set; }
    /// <summary>Raised once the thumb is released on another stop, or on each key press. Supports <c>@bind-Value</c>.</summary>
    [Parameter] public EventCallback<int> ValueChanged { get; set; }
    /// <summary>Darkens the filled part of the track towards the highest stop.</summary>
    [Parameter] public bool Darken { get; set; }
    /// <summary>Prevents any change.</summary>
    [Parameter] public bool Disabled { get; set; }
    /// <summary>Id of the native input, to give it the focus or point a label at it.</summary>
    [Parameter] public string? InputId { get; set; }
    /// <summary>CSS classes added to the container.</summary>
    [Parameter] public string? Class { get; set; }

    private readonly MotionModule _module = new("magnetic-slider.js");
    private readonly string _id = $"slider-{Guid.NewGuid():N}";
    private int _value;
    private int? _given;
    private (int Value, string Names, bool Effects)? _applied;

    private string InputName => InputId ?? $"{_id}-input";
    private int Last => Math.Max(0, Stops.Length - 1);
    private string Current => Stops.Length > 0 ? Stops[_value] : "";
    private string Position => (Last == 0 ? 0 : (double)_value / Last).ToString("0.####", CultureInfo.InvariantCulture);

    protected override void OnParametersSet()
    {
        // Without a binding, Value is only the starting stop: another render of the parent must not bring it back.
        _value = Math.Clamp(ValueChanged.HasDelegate || _given != Value ? Value : _value, 0, Last);
        _given = Value;
    }

    private Task SetAsync(int value)
    {
        value = Math.Clamp(value, 0, Last);
        // The script moved the thumb: apply the value again, in case the parent refuses the new one.
        _applied = null;
        if (value == _value) return Task.CompletedTask;
        _value = value;
        return ValueChanged.InvokeAsync(value);
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        var state = (_value, string.Join('\n', Stops), EffectsEnabled);
        if (_applied == state) return;
        _applied = state;
        await _module.InvokeAsync(JS, "place", _id, _value, Stops, EffectsEnabled);
    }

    async ValueTask IAsyncDisposable.DisposeAsync()
    {
        await _module.ReleaseAsync(JS, "dispose", _id);
        await _module.DisposeAsync();
    }
}

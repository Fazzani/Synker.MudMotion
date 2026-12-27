using Microsoft.AspNetCore.Components;

namespace Synker.MudMotion;

/// <summary>Shows a single status line and animates replacement text in place.</summary>
public partial class MotionStatusText
{
    /// <summary>Current status displayed in the line.</summary>
    [Parameter, EditorRequired] public string Text { get; set; } = string.Empty;

    /// <summary>Additional CSS classes for the status line.</summary>
    [Parameter] public string? Class { get; set; }

    /// <summary>Whether assistive technology should announce changes politely.</summary>
    [Parameter] public bool Announce { get; set; } = true;

    private string? _previousText;
    private bool _changed;

    protected override void OnParametersSet()
    {
        _changed |= _previousText is not null && _previousText != Text;
        _previousText = Text;
    }
}

using Microsoft.AspNetCore.Components;

namespace Synker.MudMotion;

/// <summary>Reveals replacement content from a single row without keeping the old controls mounted.</summary>
public partial class MotionSwap
{
    /// <summary>Change this value when replacing the content, not while editing it.</summary>
    [Parameter] public object? ContentKey { get; set; }

    /// <summary>Current contents of the surface.</summary>
    [Parameter, EditorRequired] public RenderFragment ChildContent { get; set; } = default!;

    /// <summary>Additional CSS classes for the replacement surface.</summary>
    [Parameter] public string? Class { get; set; }
}

using Microsoft.AspNetCore.Components;

namespace Synker.MudMotion;

/// <summary>Content found in both the button and the panel of a <see cref="MotionMorph"/>. It travels from one to the other.</summary>
public partial class MotionPart
{
    /// <summary>Same name in the button and in the panel. Without a counterpart, the content enters with the panel.</summary>
    [Parameter, EditorRequired] public string Name { get; set; } = "";
    /// <summary>Content that travels.</summary>
    [Parameter] public RenderFragment? ChildContent { get; set; }
    /// <summary>CSS classes added to the element.</summary>
    [Parameter] public string? Class { get; set; }
}

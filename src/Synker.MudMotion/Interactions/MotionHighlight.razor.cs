using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>Draws a single highlight behind the pointed or focused row and slides it to the next one.</summary>
public partial class MotionHighlight
{
    /// <summary>CSS selector of the rows.</summary>
    [Parameter] public string Rows { get; set; } = "a[href], button, [role=menuitem], [role=option]";
    /// <summary>Content that holds the rows.</summary>
    [Parameter] public RenderFragment? ChildContent { get; set; }
    /// <summary>CSS classes added to the container.</summary>
    [Parameter] public string? Class { get; set; }

    private readonly MotionModule _module = new("highlight.js");
    private readonly string _id = $"highlight-{Guid.NewGuid():N}";
    private (string Rows, bool Effects)? _applied;

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        var state = (Rows, EffectsEnabled);
        if (_applied == state) return;
        _applied = state;
        await _module.InvokeAsync(JS, "attach", _id, Rows, EffectsEnabled);
    }

    async ValueTask IAsyncDisposable.DisposeAsync()
    {
        if (_applied is not null) await _module.InvokeAsync(JS, "dispose", _id);
        await _module.DisposeAsync();
    }
}

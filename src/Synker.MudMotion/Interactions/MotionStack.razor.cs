using Microsoft.AspNetCore.Components;

namespace Synker.MudMotion;

/// <summary>Overlapping items followed by the number of those left out. In a <see cref="MotionMorph"/> button, each can travel to its place in the panel.</summary>
public partial class MotionStack<TItem>
{
    /// <summary>Items to show, in order.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<TItem> Items { get; set; } = [];
    /// <summary>Content of one item, usually a round picture.</summary>
    [Parameter, EditorRequired] public RenderFragment<TItem> ItemTemplate { get; set; } = _ => _ => { };
    /// <summary>Most items to show before the count of the others. At least one.</summary>
    [Parameter] public int Max { get; set; } = 4;
    /// <summary>Stable identity of an item. Defaults to the item itself.</summary>
    [Parameter] public Func<TItem, object>? ItemKey { get; set; }
    /// <summary>Name of the <see cref="MotionPart"/> an item becomes in the panel of the enclosing <see cref="MotionMorph"/>.</summary>
    [Parameter] public Func<TItem, string>? PartName { get; set; }
    /// <summary>CSS classes added to the stack.</summary>
    [Parameter] public string? Class { get; set; }

    private int Shown => Math.Max(1, Max);

    private object? KeyOf(TItem item) => ItemKey is null ? item : ItemKey(item);
}

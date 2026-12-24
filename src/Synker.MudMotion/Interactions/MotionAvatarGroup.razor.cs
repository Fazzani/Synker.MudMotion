using System.Globalization;
using Microsoft.AspNetCore.Components;

namespace Synker.MudMotion;

/// <summary>A person with a unique, nonempty key, a display name and an optional portrait.</summary>
public sealed record MotionAvatar(string Key, string Name, string? ImageUrl = null);

/// <summary>Overlapping portraits with names available by pointer, keyboard and touch.</summary>
public partial class MotionAvatarGroup
{
    /// <summary>People in display order. Missing or unavailable photos fall back to initials.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<MotionAvatar> Items { get; set; } = [];

    /// <summary>Number of portraits before the remaining people are grouped under a count. At least one.</summary>
    [Parameter] public int Limit { get; set; } = 4;

    /// <summary>Accessible name for the group. Defaults to People in the current language.</summary>
    [Parameter] public string? Label { get; set; }

    /// <summary>Additional CSS classes for the group.</summary>
    [Parameter] public string? Class { get; set; }

    private readonly string _moreId = $"motion-avatars-{Guid.NewGuid():N}";
    private readonly HashSet<string> _failed = [];
    private int Shown => Math.Clamp(Limit, 1, Items.Count);

    private static string MoreLabel(int count) => count == 1
        ? MotionLanguage.T("+1 other person", "+1 autre personne")
        : MotionLanguage.T($"+{count} other people", $"+{count} autres personnes");

    private static string Initials(string name)
    {
        var words = name.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        if (words.Length == 0) return "?";
        var first = StringInfo.GetNextTextElement(words[0]);
        return (words.Length == 1 ? first : first + StringInfo.GetNextTextElement(words[^1])).ToUpperInvariant();
    }
}

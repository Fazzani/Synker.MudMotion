using Microsoft.AspNetCore.Components;

namespace Synker.MudMotion;

/// <summary>Displays an accessible stack of individually timed notifications.</summary>
public partial class MotionToaster : IDisposable
{
    /// <summary>Queue owned by the current UI scope. Use one host per queue.</summary>
    [Parameter, EditorRequired] public MotionToasts Source { get; set; } = default!;

    /// <summary>Accessible name for the dismiss button unless overridden by the notification.</summary>
    [Parameter] public string? CloseLabel { get; set; }

    /// <summary>Accessible name for the button that reveals queued messages.</summary>
    [Parameter] public string? MoreLabel { get; set; }

    /// <summary>Optional application handler for executing an action and reporting failures.</summary>
    [Parameter] public Func<Func<Task>, Task>? RunAction { get; set; }

    /// <summary>Additional CSS classes for the notification host.</summary>
    [Parameter] public string? Class { get; set; }

    private MotionToasts? _source;

    protected override void OnParametersSet()
    {
        base.OnParametersSet();
        if (_source == Source) return;
        Dispose();
        _source = Source;
        _source.Changed += Refresh;
    }

    private void Refresh() => _ = InvokeAsync(StateHasChanged);

    private async Task CloseAsync(MotionToastEntry entry)
    {
        if (!Source.Items.Contains(entry)) return;
        Source.Dismiss(entry.Id);
        if (entry.Toast.OnCloseAsync is { } close) await close();
    }

    private async Task RunAsync(MotionToastEntry entry)
    {
        if (entry.Running || entry.Toast.RunAsync is not { } run || !Source.Items.Contains(entry)) return;
        entry.Running = true;
        var revision = entry.Revision;
        try
        {
            if (RunAction is null) await run();
            else await RunAction(run);
            if (revision == entry.Revision && entry.Toast.DismissOnAction) Source.Dismiss(entry.Id);
        }
        finally { entry.Running = false; }
    }

    public void Dispose()
    {
        if (_source is not null) _source.Changed -= Refresh;
    }
}

using MudBlazor;

namespace Synker.MudMotion;

/// <summary>Presentation and lifetime of a notification. A null duration disables expiry.</summary>
public record MotionToast(string Text, string? Action = null, Func<Task>? RunAsync = null)
{
    public Severity Severity { get; init; } = RunAsync is null ? Severity.Info : Severity.Success;
    public bool Loading { get; init; }
    public bool Urgent { get; init; }
    public bool AutoHide { get; init; } = true;
    public bool Persistent { get; init; }
    public bool Dismissible { get; init; } = true;
    public string? CloseLabel { get; init; }
    public Func<Task>? OnCloseAsync { get; init; }
    public bool DismissOnAction { get; init; } = true;
    public bool PauseOnHover { get; init; } = true;
    public bool PauseOnFocus { get; init; } = true;
    public string? DeduplicationKey { get; init; }

    private readonly TimeSpan? _duration;
    private readonly bool _customDuration;
    public TimeSpan? Duration
    {
        get => Loading || Persistent || !AutoHide ? null : _customDuration ? _duration :
            RunAsync is not null ? TimeSpan.FromSeconds(8) : Severity switch
            {
                Severity.Success => TimeSpan.FromSeconds(3),
                Severity.Warning => TimeSpan.FromSeconds(6),
                Severity.Error => null,
                _ => TimeSpan.FromSeconds(4)
            };
        init { _duration = value; _customDuration = true; }
    }
}

/// <summary>A notification retains its identity when its content changes.</summary>
public sealed class MotionToastEntry(long id, MotionToast toast, long timestamp)
{
    public long Id { get; } = id;
    public MotionToast Toast { get; internal set; } = toast;
    public int Count { get; internal set; } = 1;
    public int Revision { get; internal set; }
    internal long Timestamp { get; set; } = timestamp;
    internal bool Running { get; set; }
}

/// <summary>One queue per UI scope. The browser only counts time while a message is readable.</summary>
public sealed class MotionToasts(TimeProvider? timeProvider = null)
{
    private readonly TimeProvider _clock = timeProvider ?? TimeProvider.System;
    private readonly List<MotionToastEntry> _items = [];
    private long _nextId;
    public event Action? Changed;
    public IReadOnlyList<MotionToastEntry> Items => _items;

    public long Show(MotionToast toast)
    {
        var now = _clock.GetTimestamp();
        var entry = _items.FirstOrDefault(item => toast.DeduplicationKey is { } key
            ? item.Toast.DeduplicationKey == key
            : !toast.Loading && item.Toast == toast && _clock.GetElapsedTime(item.Timestamp, now) <= TimeSpan.FromSeconds(2));
        if (entry is null) entry = new(++_nextId, toast, now);
        else
        {
            _items.Remove(entry);
            entry.Toast = toast;
            entry.Count++;
            entry.Timestamp = now;
            entry.Revision++;
        }
        _items.Insert(0, entry);
        Changed?.Invoke();
        return entry.Id;
    }

    public void Update(long id, MotionToast toast)
    {
        if (_items.Find(item => item.Id == id) is not { } entry) return;
        entry.Count = 1;
        entry.Toast = toast;
        entry.Timestamp = _clock.GetTimestamp();
        entry.Revision++;
        Changed?.Invoke();
    }

    public void Dismiss(long id)
    {
        if (_items.RemoveAll(item => item.Id == id) > 0) Changed?.Invoke();
    }

    public void DismissAll()
    {
        if (_items.Count == 0) return;
        _items.Clear();
        Changed?.Invoke();
    }

    /// <summary>Resolve a new or existing capsule in place. Failures are reported and rethrown to the caller.</summary>
    public async Task TrackAsync(Func<Task> operation, string loading, string success, string error, long? id = null)
    {
        var pending = new MotionToast(loading) { Loading = true };
        if (id is null) id = Show(pending);
        else Update(id.Value, pending);
        try
        {
            await operation();
            Update(id.Value, new(success) { Severity = Severity.Success });
        }
        catch
        {
            Update(id.Value, new(error) { Severity = Severity.Error });
            throw;
        }
    }
}

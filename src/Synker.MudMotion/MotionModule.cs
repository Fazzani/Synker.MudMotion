using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>Loads a script of the package on its first call. A lost circuit or a disposed component ends quietly.</summary>
internal sealed class MotionModule(string file) : IAsyncDisposable
{
    private Task<IJSObjectReference>? _load;
    private bool _disposed;

    public async Task InvokeAsync(IJSRuntime js, string method, params object?[] args)
    {
        if (_disposed) return;
        try
        {
            _load ??= js.InvokeAsync<IJSObjectReference>("import", $"./_content/Synker.MudMotion/{file}").AsTask();
            var module = await _load;
            if (!_disposed) await module.InvokeVoidAsync(method, args);
        }
        catch (Exception ex) when (ex is JSException or JSDisconnectedException or OperationCanceledException) { }
    }

    public async ValueTask DisposeAsync()
    {
        _disposed = true;
        if (_load is null) return;
        try
        {
            var module = await _load;
            await module.DisposeAsync();
        }
        catch (Exception ex) when (ex is JSException or JSDisconnectedException or OperationCanceledException) { }
    }
}

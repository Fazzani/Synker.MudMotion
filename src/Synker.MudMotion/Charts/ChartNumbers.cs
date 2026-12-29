using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Synker.MudMotion;

/// <summary>Drives the rolling digits of a chart. A lost circuit, or a browser that stops answering, ends quietly.</summary>
internal sealed class ChartNumbers : IAsyncDisposable
{
    private IJSObjectReference? _module;
    private ElementReference _element;
    private bool _disposed;

    public async Task ConnectAsync(IJSRuntime js, ElementReference element)
    {
        try
        {
            var module = await js.InvokeAsync<IJSObjectReference>("import", "./_content/Synker.MudMotion/chart-controls.js");
            if (_disposed)
            {
                await module.DisposeAsync();
                return;
            }

            _element = element;
            _module = module;
            await module.InvokeVoidAsync("enhanceChartNumbers", element);
        }
        catch (Exception ex) when (ex is JSDisconnectedException or OperationCanceledException)
        {
        }
    }

    public async ValueTask DisposeAsync()
    {
        _disposed = true;
        if (_module is null)
        {
            return;
        }

        try
        {
            await _module.InvokeVoidAsync("disconnectChartNumbers", _element);
            await _module.DisposeAsync();
        }
        catch (Exception ex) when (ex is JSDisconnectedException or OperationCanceledException)
        {
        }
    }
}

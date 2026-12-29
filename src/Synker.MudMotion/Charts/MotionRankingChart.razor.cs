using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;
using MudBlazor;
using static Synker.MudMotion.MotionLanguage;

namespace Synker.MudMotion;

public partial class MotionRankingChart : IAsyncDisposable
{
    /// <summary>Visible and accessible name of the ranking.</summary>
    [Parameter] public string Label { get; set; } = "Ranking";

    /// <summary>Values to rank in descending order. Non-finite values are omitted.</summary>
    [Parameter] public double[] Values { get; set; } = [];

    /// <summary>Item names aligned with the values. Use unique names to preserve row identity across reorders.</summary>
    [Parameter] public string[] Labels { get; set; } = [];

    /// <summary>MudBlazor theme color of the ranking bars.</summary>
    [Parameter] public Color Color { get; set; } = Color.Primary;

    [Inject] private IJSRuntime JS { get; set; } = default!;

    private ElementReference _element;
    private readonly ChartNumbers _numbers = new();
    private RankingRow[] _rows = [];
    private CancellationTokenSource? _settling;
    private double _magnitude = 1;
    private double _minimum;
    private double _maximum;

    private string ChartStyle => $"--chart-accent: var(--mud-palette-{Color.ToString().ToLowerInvariant()}, currentColor); --rank-zero: {Percent(Normalize(0))}";

    protected override void OnParametersSet()
    {
        var occurrences = new Dictionary<string, int>(StringComparer.Ordinal);
        var labels = Labels ?? [];
        var rows = new List<RankingRow>();
        var values = Values ?? [];
        for (var index = 0; index < values.Length; index++)
        {
            var label = index < labels.Length ? labels[index] : null;
            var named = !string.IsNullOrWhiteSpace(label);
            var occurrence = index;
            if (named)
            {
                occurrence = occurrences.GetValueOrDefault(label!);
                occurrences[label!] = occurrence + 1;
            }

            if (double.IsFinite(values[index]))
            {
                rows.Add(new((named ? label : null, occurrence),
                    named ? label! : $"{T("Item", "Élément")} {index + 1}", values[index]));
            }
        }

        var ranked = rows.OrderByDescending(row => row.Value)
            .Select((row, index) => row with { Rank = index + 1 })
            .ToArray();
        // Reparenting a keyed item during a sort can cancel its CSS transition.
        var previousOrder = _rows.Select((row, index) => (row.Key, index)).ToDictionary(item => item.Key, item => item.index);
        _rows = ranked.OrderBy(row => previousOrder.GetValueOrDefault(row.Key, int.MaxValue)).ToArray();
        _settling?.Cancel();
        if (!EffectsEnabled) _rows = ranked;
        else if (!_rows.SequenceEqual(ranked)) _ = SettleAsync(ranked, (_settling = new()).Token);

        _magnitude = ranked.Length == 0 ? 1 : Math.Max(Math.Abs(ranked[0].Value), Math.Abs(ranked[^1].Value));
        if (_magnitude == 0)
        {
            _magnitude = 1;
        }

        _maximum = ranked.Length == 0 ? 0 : Math.Max(0, ranked[0].Value / _magnitude);
        _minimum = ranked.Length == 0 ? 0 : Math.Min(0, ranked[^1].Value / _magnitude);
    }

    // Assistive technology reads the document order, so it follows the ranks once the 360 ms transition is over.
    private async Task SettleAsync(RankingRow[] ranked, CancellationToken cancel)
    {
        try
        {
            await Task.Delay(450, cancel);
        }
        catch (OperationCanceledException)
        {
            return;
        }
        _rows = ranked;
        StateHasChanged();
    }

    private string RowStyle(RankingRow row, int index)
    {
        var zero = Normalize(0);
        var value = Normalize(row.Value);
        return $"--rank-index: {index}; --rank-start: {Percent(Math.Min(zero, value))}; --rank-width: {Percent(Math.Abs(value - zero))}";
    }

    private double Normalize(double value) => _maximum == _minimum ? 0 : (value / _magnitude - _minimum) / (_maximum - _minimum);
    private static string Percent(double value) => Invariant(value * 100) + "%";
    private static string Invariant(double value) => value.ToString("G", CultureInfo.InvariantCulture);

    protected override Task OnAfterRenderAsync(bool firstRender) => firstRender
        ? _numbers.ConnectAsync(JS, _element)
        : Task.CompletedTask;

    ValueTask IAsyncDisposable.DisposeAsync()
    {
        _settling?.Cancel();
        return _numbers.DisposeAsync();
    }

    private sealed record RankingRow((string? Label, int Occurrence) Key, string Label, double Value)
    {
        public int Rank { get; init; }
    }
}

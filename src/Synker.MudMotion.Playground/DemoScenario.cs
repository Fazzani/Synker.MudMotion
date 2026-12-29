using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.RegularExpressions;
using Synker.MudMotion.Generative;
using static Synker.MudMotion.MotionLanguage;
using static Synker.MudMotion.Playground.SummaryMetrics;

namespace Synker.MudMotion.Playground;

internal record DemoScenario(string Id, string Name, string Prompt, string Title, string Chart,
    string Label, string Note, Series Current, Series Previous, Metric[] Metrics, Metric[] PreviousMetrics)
{
    public static DemoScenario[] Examples()
    {
        string[] days = IsFrench ? ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        string[] channels = ["Direct", T("Search", "Recherche"), T("Partners", "Partenaires"), T("Social", "Réseaux")];
        string[] services = ["Gateway", "Orders", "Search", "Billing"];
        return [
            new("api", "API Monitoring",
                T("Show API latency over the last seven days.", "Analyse la latence de mon API sur les sept derniers jours."),
                T("API performance", "Performances de l’API"), "MotionLineChart",
                T("P95 latency (ms)", "Latence P95 (ms)"),
                T("**Friday** had the highest latency.", "Le pic de latence a eu lieu **vendredi**."),
                new([320, 365, 290, 420, 680, 460, 315], days), new([270, 310, 260, 340, 480, 325, 280], days),
                [new("P50", "245", "ms"), new("P95 max", "680", "ms"), new(T("Errors", "Erreurs"), T("0.4", "0,4"), "%")],
                [new("P50", "189", "ms"), new("P95 max", "480", "ms"), new(T("Errors", "Erreurs"), T("0.2", "0,2"), "%")]),
            new("sales", "Business Analytics",
                T("Break down this week’s revenue by channel.", "Montre la répartition des ventes de la semaine par canal."),
                T("Weekly revenue", "Ventes de la semaine"), "MotionDonutChart",
                T("Revenue by channel (€)", "Ventes par canal (€)"),
                T("**Direct** sales lead this week.", "Les ventes **directes** dominent cette semaine."),
                new([5400, 3600, 2100, 900], channels), new([4500, 3400, 1800, 800], channels),
                [new(T("Revenue", "Ventes"), T("€12,000", "12 000"), T("", "€")), new(T("Orders", "Commandes"), "240", ""), new(T("Avg. order", "Panier moyen"), T("€50", "50"), T("", "€"))],
                [new(T("Revenue", "Ventes"), T("€10,500", "10 500"), T("", "€")), new(T("Orders", "Commandes"), "210", ""), new(T("Avg. order", "Panier moyen"), T("€50", "50"), T("", "€"))]),
            new("ops", "DevOps Assistant",
                T("Rank services by failed builds this week.", "Classe les services par nombre de builds en échec cette semaine."),
                T("Pipeline health", "État des pipelines"), "MotionRankingChart",
                T("Failed builds by service", "Échecs par service"),
                T("**Gateway** has the most failed builds.", "**Gateway** compte le plus d’échecs."),
                new([8, 2, 5, 1], services), new([3, 5, 1, 2], services),
                [new("Builds", "400", ""), new(T("Failed", "Échecs"), "16", ""), new(T("Success", "Succès"), "96", "%")],
                [new("Builds", "275", ""), new(T("Failed", "Échecs"), "11", ""), new(T("Success", "Succès"), "96", "%")])
        ];
    }

    private static readonly (string Kind, string Words)[] Charts =
    [
        ("MotionBarChart", "bars?|barres?|bâtons?"), ("MotionDonutChart", "donuts?|anneaux?"), ("MotionAreaChart", "areas?|aires?"),
        ("MotionLineChart", "lines?|courbes?"), ("MotionRankingChart", "rankings?|classements?")
    ];

    // Whole words only: “partenaire” is not “aire”.
    public static bool Mentions(string prompt, string words) =>
        Regex.IsMatch(prompt, $@"\b(?:{words})\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    public static string? RequestedChart(string prompt) => Charts.FirstOrDefault(chart => Mentions(prompt, chart.Words)).Kind;

    // Last week, drawn like the chart it is compared with.
    public object Comparison(string? chart) => new
    {
        id = "prior", type = Charts.Any(known => known.Kind == chart) ? chart : Chart,
        props = new { Label = T("Last week · ", "Semaine précédente · ") + Label, Color = "Primary" },
        data = new { Values = "previous", Labels = "previous" }
    };

    public static string CompareLabel(bool shown) => shown
        ? T("Hide comparison", "Masquer la comparaison") : T("Compare with last week", "Comparer à la semaine précédente");

    public object[] Components(string prompt)
    {
        var chart = RequestedChart(prompt) ?? Chart;
        return [
            new { id = "title", type = "Heading", props = new { text = Title } },
            new { id = "metrics", type = "SummaryMetrics", props = new { } },
            new { id = "chart", type = chart, props = new { Label, Color = "Tertiary" }, data = new { Values = Id, Labels = Id } },
            new { id = "note", type = "Markdown", props = new { text = Note } },
            new { id = "compare", type = "ActionButton", props = new { text = CompareLabel(false) }, action = "compare" }
        ];
    }

    public async IAsyncEnumerable<string> Simulate(string prompt, [EnumeratorCancellation] CancellationToken token = default)
    {
        foreach (var component in Components(prompt))
        {
            await Task.Delay(350, token);
            var node = JsonSerializer.SerializeToElement(component);
            if (node.GetProperty("type").GetString() == "Markdown")
            {
                var intro = Note[..Note.IndexOf(' ')];
                yield return JsonSerializer.Serialize(new { op = "add", component = new {
                    id = "note", type = "Markdown", props = new { text = intro }
                }});
                await Task.Delay(200, token);
                yield return JsonSerializer.Serialize(new { op = "update", id = "note", props = new { text = Note } });
            }
            else yield return JsonSerializer.Serialize(new { op = "add", component });
        }
    }
}

using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.AI;
using Microsoft.JSInterop;
using Synker.MudMotion.Generative;

var catalog = new GenerativeCatalog(new GenerativeOptions { MaxComponents = 2, MaxBytes = 1200 }
    .AddMudMotionCharts().AddMudBlazorComponents().AddAction("refresh"));
var data = new Dictionary<string, Series> { ["api"] = new([1, 2], ["A", "B"]) };
const string title = """{"id":"title","type":"Heading","props":{"text":"Hello"}}""";
const string chart = """{"id":"chart","type":"MotionLineChart","props":{"Label":"Latency"},"data":{"Values":"api","Labels":"api"}}""";
const string button = """{"id":"go","type":"ActionButton","props":{"text":"Load"},"action":"refresh"}""";
static string Doc(string nodes) => """{"id":"sample","version":"1.0","components":[""" + nodes + "]}";

static void Reject(Action action)
{
    try { action(); }
    catch (FormatException) { return; }
    throw new Exception("Invalid input accepted.");
}

var start = catalog.Parse(Doc(""), data);
var initial = catalog.Parse(Doc(title + "," + chart), data);
foreach (var invalid in new[]
{
    "null", "{", "{}", Doc("null"), Doc(title + "," + title), Doc(title + "," + chart + "," + button),
    Doc(title.Replace("Heading", "MudHtml")), Doc(title.Replace("text", "Style")),
    Doc(title.Replace("Hello", new string('x', 1300))), Doc(title.Replace("\"Hello\"", "null")),
    Doc(title.Replace("\"Hello\"", "[[[[[[1]]]]]]")), Doc(chart.Replace("api", "missing")),
    Doc(chart.Replace("Label\"", "Values\"")), Doc(button.Replace("refresh", "delete")),
    Doc(button.Replace("ActionButton", "Heading")), Doc(title.Replace("\"text\":", "\"text\":1,\"text\":")),
    Doc(title.Replace("\"id\"", "\"key\"")), Doc(title.Replace("{\"text\":\"Hello\"}", "null")),
    Doc(title).Replace("1.0", "2.0")
}) Reject(() => catalog.Parse(invalid, data));
// Markdown that is nested too deeply to render is refused with the document, not while the page renders.
var markdown = title.Replace("Heading", "Markdown");
if (catalog.Parse(Doc(markdown.Replace("Hello", "> - **Hello**")), data).Count != 1) throw new Exception("Markdown refused.");
Reject(() => catalog.Parse(Doc(markdown.Replace("Hello", new string('>', 128) + "x")), data));
Reject(() => catalog.Apply(catalog.Parse(Doc(markdown), data),
    """{"op":"update","id":"title","props":{"text":"DEEP"}}""".Replace("DEEP", new string('>', 128)), data));
// Half of a surrogate pair can't be read as text. It is refused on every entry.
Reject(() => catalog.Parse(Doc(title.Replace("Hello", "\\ud800")), data));
Reject(() => catalog.Parse(Doc(title.Replace("text", "\\ud800")), data));
if (catalog.Parse(Doc(title.Replace("Hello", "\\ud83d\\ude00")), data).Count != 1) throw new Exception("Emoji refused.");
Reject(() => catalog.Parse(Doc(chart), new Dictionary<string, Series> { ["api"] = new([double.NaN], ["A"]) }));
Reject(() => catalog.Apply(initial, """{"op":"remove","id":"absent"}""", data));
Reject(() => catalog.Apply(initial, """{"op":"update","id":"title","props":{"Style":"red"}}""", data));
var changed = catalog.ApplyAgUI(initial,
    """{"type":"CUSTOM","name":"mudmotion.operation","value":{"op":"update","id":"title","props":{"text":"New"}}}""", data);
if (!changed.Json.Contains("New") || !initial.Json.Contains("Hello")) throw new Exception("Update isolation failed.");
var removed = catalog.Apply(changed, """{"op":"remove","id":"chart"}""", data);
if (removed.Count != 1) throw new Exception("Remove failed.");
var surface = GenerativeCatalog.ToA2UI(initial).ToArray();
if (catalog.FromA2UI(surface[0], surface[1], data).Json != initial.Json) throw new Exception("Surface mismatch.");
Reject(() => catalog.FromA2UI(surface[0], surface[1].Replace("sample", "other"), data));
Reject(() => catalog.FromA2UI(surface[0], surface[1].Replace("Heading", "Unknown"), data));
var basic = new GenerativeCatalog(new GenerativeOptions().AddMudBlazorComponents().AddLayouts());
Reject(() => basic.FromA2UI(
    """{"version":"v0.9","createSurface":{"surfaceId":"s","catalogId":"CATALOG"}}""".Replace("CATALOG", GenerativeCatalog.BasicCatalogId),
    """{"version":"v0.9","updateComponents":{"surfaceId":"s","components":[{"id":"root","component":"Column","children":["t"]},{"id":"t","component":"Text","text":"\ud800"}]}}""", data));
static async IAsyncEnumerable<ChatResponseUpdate> Chunks()
{
    yield return new(ChatRole.Assistant, title[..5]);
    await Task.Yield();
    yield return new(ChatRole.Assistant, title[5..] + "\r\n" + chart);
}
var count = 0;
await foreach (var frame in catalog.StreamAsync(start, AgentStream.DecodeAsync(Chunks(), 1200), data))
    if (frame.Count != ++count) throw new Exception("Invalid frame.");
if (count != 2) throw new Exception("Incomplete stream.");
using var cancelled = new CancellationTokenSource();
cancelled.Cancel();
try
{
    await foreach (var frame in catalog.StreamAsync(start, AgentStream.DecodeAsync(Chunks(), 1200), data, cancelled.Token))
        throw new Exception("Cancelled stream emitted a frame.");
    throw new Exception("Missing cancellation.");
}
catch (OperationCanceledException) { }
var custom = new GenerativeCatalog(new GenerativeOptions().AddComponent<IncidentCard>("Incident", "Title", "Count"));
var incident = Doc("""{"id":"one","type":"Incident","props":{"Title":"Failure","Count":3}}""");
if (custom.Parse(incident, data).Count != 1) throw new Exception("Custom component missing.");
Reject(() => custom.Parse(incident.Replace("Title", "InternalLink"), data));
Reject(() => custom.Parse(incident.Replace("3", "true"), data));
Reject(() => custom.Parse(Doc(title), data));

// A browser that stops answering cancels the calls in progress. A chart that lets that through closes the whole session.
foreach (var lost in new[] { "import", "enhanceChartNumbers", "disconnectChartNumbers", "" })
{
    var numbers = (IAsyncDisposable)Activator.CreateInstance(
        typeof(Synker.MudMotion.MotionScope).Assembly.GetType("Synker.MudMotion.ChartNumbers", true)!)!;
    await (Task)numbers.GetType().GetMethod("ConnectAsync")!.Invoke(numbers, [new LostBrowser(lost), default(ElementReference)])!;
    await numbers.DisposeAsync();
}
Console.WriteLine("Generative contracts, data, updates, protocols, streaming and lost connections passed.");

/// <summary>Cancels the named call, or the release of the script when the name is empty.</summary>
file sealed class LostBrowser(string lost) : IJSRuntime, IJSObjectReference
{
    public ValueTask<T> InvokeAsync<T>(string name, object?[]? args) => name == lost
        ? ValueTask.FromException<T>(new TaskCanceledException($"{name} was canceled."))
        : ValueTask.FromResult(name == "import" ? (T)(object)this : default!);
    public ValueTask<T> InvokeAsync<T>(string name, CancellationToken token, object?[]? args) => InvokeAsync<T>(name, args);
    public ValueTask DisposeAsync() => lost == "" ? ValueTask.FromException(new TaskCanceledException("Release was canceled.")) : default;
}

public sealed class IncidentCard : Microsoft.AspNetCore.Components.ComponentBase
{
    [Microsoft.AspNetCore.Components.Parameter] public string Title { get; set; } = "";
    [Microsoft.AspNetCore.Components.Parameter] public int Count { get; set; }
    [Microsoft.AspNetCore.Components.Parameter] public string InternalLink { get; set; } = "";
}

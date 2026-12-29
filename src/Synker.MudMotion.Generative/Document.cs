using System.Diagnostics;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using MudBlazor;

namespace Synker.MudMotion.Generative;

public record GenerativeAction(string Id, string Name);
public sealed record FieldValue(string? Text = null, int Start = 0, int? End = null);
public record Series(double[] Values, string[] Labels);

internal record Node(string Id, string Type, Dictionary<string, JsonElement> Props,
    Dictionary<string, string>? Data = null, string? Action = null, List<Node>? Children = null);
internal record Document(string Version, string Id, List<Node> Components);
internal record Change(string Op, string? Id = null, Node? Component = null,
    Dictionary<string, JsonElement>? Props = null, string? Parent = null);
internal record Block(string Id, string Kind, Type Component, Dictionary<string, object> Parameters, string? Action, string? Parent, string? SeriesKey);

public sealed class GenerativeDocument
{
    internal GenerativeDocument(GenerativeCatalog catalog, Document source, List<Block> blocks, string json)
    {
        Catalog = catalog;
        Source = source;
        Blocks = blocks;
        Json = json;
    }
    internal GenerativeCatalog Catalog { get; }
    internal Document Source { get; }
    internal IReadOnlyList<Block> Blocks { get; }
    public string Json { get; }
    public string Id => Source.Id;
    public int Count => Blocks.Count;
    public bool Contains(string id) => Blocks.Any(b => b.Id == id);
    public string? GetComponentType(string id) => Blocks.FirstOrDefault(b => b.Id == id)?.Kind;
}

public sealed partial class GenerativeCatalog
{
    private T Read<T>(string input) where T : class
    {
        if (Encoding.UTF8.GetByteCount(input) > MaxBytes) throw new FormatException("Document too large.");
        try
        {
            return JsonSerializer.Deserialize<T>(input, json) ?? throw new FormatException("Empty document.");
        }
        catch (JsonException ex) { throw new FormatException($"Invalid JSON at {ex.Path}.", ex); }
    }

    public GenerativeDocument Parse(string input, IReadOnlyDictionary<string, Series> data) =>
        Validate(Read<Document>(input), data);

    private GenerativeDocument Validate(Document source, IReadOnlyDictionary<string, Series> data)
    {
        Identifier(source.Id);
        if (source.Version != "1.0" || source.Components.Count > MaxComponents)
            throw new FormatException("Unsupported version or component limit exceeded.");
        var ids = new HashSet<string>();
        var blocks = new List<Block>();
        foreach (var root in source.Components) Visit(root, null, 1);

        void Visit(Node node, Node? parent, int depth)
        {
            if (depth > MaxDepth || blocks.Count >= MaxComponents)
                throw new FormatException("Component depth or count exceeded.");
            if (node is null || !ids.Add(Identifier(node.Id))) throw new FormatException("Missing or repeated component.");
            if (!types.TryGetValue(node.Type, out var def)) throw new FormatException("Unknown component.");
            if (def.Container != (node.Children != null) || (parent?.Type == "MudGrid") != (node.Type == "MudItem"))
                throw new FormatException("Invalid child structure. MudGrid requires MudItem children.");
            if (node.Type == "ActionButton" ? node.Action is null || !actions.Contains(node.Action) : node.Action != null)
                throw new FormatException("Unsupported action.");
            if (node.Props.Keys.Any(key => !def.Fields.TryGetValue(key, out var t) || t.IsArray))
                throw new FormatException("Unknown or data-only parameter.");
            Dictionary<string, object> parameters = [];
            foreach (var (key, type) in def.Fields)
            {
                if (type.IsArray) continue;
                if (node.Props.TryGetValue(key, out var value)) parameters.Add(key, ConvertValue(type, value));
                else if (type == typeof(Color)) parameters.Add(key, Color.Primary);
                else throw new FormatException($"Missing {key}.");
            }
            if (node.Type == "MudItem" && (int)parameters["md"] is < 1 or > 12 ||
                node.Type == "ThinkingStates" && (int)parameters["Step"] is < 0 or > 3 ||
                node.Type == "MotionProgress" && (double)parameters["Value"] is < 0 or > 100)
                throw new FormatException("Parameter out of range.");
            // Rendering would throw on the same text and end the circuit.
            if (node.Type == "Markdown" && def.Component == typeof(TextBlock)) TextBlock.ToHtml((string)parameters["text"]);
            string? seriesKey = null;
            if (def.Choices)
            {
                if (node.Data is not { Count: 1 } || !node.Data.TryGetValue("Items", out var items) ||
                    !data.TryGetValue(Identifier(items), out var choices) || choices.Labels.Length is < 1 or > 128 ||
                    choices.Labels.Any(s => string.IsNullOrWhiteSpace(s) || s.Length > 128) ||
                    choices.Labels.Distinct().Count() != choices.Labels.Length)
                    throw new FormatException("Invalid choices.");
                parameters.Add("Items", choices.Labels.ToArray());
            }
            else if (def.Chart)
            {
                if (node.Data is not { Count: 2 } ||
                    !node.Data.TryGetValue("Values", out var values) || !node.Data.TryGetValue("Labels", out var labels) ||
                    values != labels || !data.TryGetValue(Identifier(values), out var series) ||
                    series.Values.Length is < 1 or > 128 || series.Labels.Length != series.Values.Length ||
                    series.Labels.Any(s => string.IsNullOrWhiteSpace(s) || s.Length > 128) ||
                    series.Values.Any(n => !double.IsFinite(n) || Math.Abs(n) > 1e12 || node.Type == "MotionDonutChart" && n < 0))
                    throw new FormatException("Invalid chart data.");
                seriesKey = values;
                parameters.Add("Values", series.Values.ToArray());
                parameters.Add("Labels", series.Labels.ToArray());
            }
            else if (node.Data != null) throw new FormatException("Unexpected data binding.");
            blocks.Add(new(node.Id, node.Type, def.Component, parameters, node.Action, parent?.Id, seriesKey));
            if (node.Children != null)
                foreach (var child in node.Children) Visit(child, node, depth + 1);
        }
        var canonical = JsonSerializer.Serialize(source, json);
        if (Encoding.UTF8.GetByteCount(canonical) > MaxBytes) throw new FormatException("Document too large.");
        return new(this, source, blocks, canonical);
    }

    private static object ConvertValue(Type type, JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.String && value.GetString() is { Length: > 0 and <= 1024 } s)
        {
            if (type == typeof(string)) return s;
            if (type == typeof(Color) && Enum.GetNames<Color>().Contains(s)) return Enum.Parse<Color>(s);
        }
        if (value.ValueKind == JsonValueKind.Number)
        {
            if (type == typeof(int) && value.TryGetInt32(out var i)) return i;
            if (type == typeof(double) && value.TryGetDouble(out var d) && Math.Abs(d) <= 1e12) return d;
        }
        if (type == typeof(bool) && value.ValueKind is JsonValueKind.True or JsonValueKind.False)
            return value.GetBoolean();
        throw new FormatException($"Invalid {type.Name} parameter.");
    }

    public GenerativeDocument Apply(GenerativeDocument current, string operation, IReadOnlyDictionary<string, Series> data)
    {
        if (current.Catalog != this) throw new ArgumentException("Different catalog.");
        var change = Read<Change>(operation);
        var nodes = Copy(current.Source.Components);
        static List<Node> Copy(List<Node> list) => list.Select(node => node.Children == null
            ? node : node with { Children = Copy(node.Children) }).ToList();
        static List<Node>? Find(List<Node> list, string id)
        {
            foreach (var n in list)
            {
                if (n.Id == id) return list;
                if (n.Children != null && Find(n.Children, id) is { } found) return found;
            }
            return null;
        }
        if (change.Op == "add" && change is { Component: { } component, Id: null, Props: null })
        {
            var target = change.Parent == null ? nodes :
                Find(nodes, change.Parent)?.First(n => n.Id == change.Parent).Children
                ?? throw new FormatException("Unknown container.");
            target.Add(component);
        }
        else
        {
            if (change.Parent != null || change.Id == null || Find(nodes, change.Id) is not { } target)
                throw new FormatException("Invalid operation target.");
            var index = target.FindIndex(n => n.Id == change.Id);
            switch (change)
            {
                case { Op: "remove", Component: null, Props: null }:
                    target.RemoveAt(index);
                    break;
                case { Op: "replace", Component: { } replacement, Props: null } when replacement.Id == change.Id:
                    target[index] = replacement;
                    break;
                case { Op: "update", Props: { Count: > 0 } patch, Component: null }:
                    var props = new Dictionary<string, JsonElement>(target[index].Props);
                    foreach (var (key, value) in patch) props[key] = value;
                    target[index] = target[index] with { Props = props };
                    break;
                default: throw new FormatException("Invalid operation or target.");
            }
        }
        return Validate(current.Source with { Components = nodes }, data);
    }

    public async IAsyncEnumerable<GenerativeDocument> StreamAsync(GenerativeDocument start,
        IAsyncEnumerable<string> operations, IReadOnlyDictionary<string, Series> data,
        [EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        using var activity = GenerativeTelemetry.Source.StartActivity("ui.stream");
        var time = Stopwatch.StartNew();
        var count = 0;
        try
        {
            await foreach (var operation in operations.WithCancellation(cancellationToken))
            {
                cancellationToken.ThrowIfCancellationRequested();
                start = Apply(start, operation, data);
                if (count++ == 0) GenerativeTelemetry.First.Record(time.Elapsed.TotalMilliseconds);
                GenerativeTelemetry.Frames.Add(1);
                yield return start;
            }
        }
        finally
        {
            activity?.SetTag("ui.frames", count);
            activity?.SetTag("ui.cancelled", cancellationToken.IsCancellationRequested);
            GenerativeTelemetry.Duration.Record(time.Elapsed.TotalMilliseconds);
        }
    }
}

using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using System.Text.Json;
using Synker.MudMotion.Generative;

namespace Synker.MudMotion.Playground;

internal static class DemoStream
{
    public sealed record Request(string ThreadId, string RunId, Message[] Messages);
    public sealed record Message(string Role, JsonElement Content);

    public static IResult Run(string scenario, Request input, GenerativeCatalog catalog, CancellationToken token)
    {
        var example = DemoScenario.Examples().FirstOrDefault(e => e.Id == scenario);
        var text = input.Messages?.LastOrDefault(m => m?.Role == "user")?.Content;
        if (example == null || input.ThreadId is not { Length: > 0 and <= 128 } ||
            input.RunId is not { Length: > 0 and <= 128 } || text is not { ValueKind: JsonValueKind.String } ||
            Read(text.Value) is not { Length: > 0 and <= 800 } prompt) return Results.BadRequest();
        return TypedResults.ServerSentEvents(Events(input, example, prompt, catalog, token));
    }

    // Half of a surrogate pair passes the JSON parser and only throws here.
    private static string? Read(JsonElement text)
    {
        try { return text.GetString(); }
        catch (InvalidOperationException) { return null; }
    }

    private static async IAsyncEnumerable<SseItem<string>> Events(Request input, DemoScenario scenario, string prompt,
        GenerativeCatalog catalog, [EnumeratorCancellation] CancellationToken token)
    {
        static SseItem<string> Event(object payload) => new(JsonSerializer.Serialize(payload));
        var threadId = input.ThreadId;
        var runId = input.RunId;
        var data = new Dictionary<string, Series> { [scenario.Id] = scenario.Current, ["previous"] = scenario.Previous };
        var current = catalog.Parse(JsonSerializer.Serialize(new { version = "1.0", id = scenario.Id, components = Array.Empty<object>() }), data);
        yield return Event(new { type = "RUN_STARTED", threadId, runId });
        yield return Event(new { type = "STATE_SNAPSHOT", snapshot = new { document = JsonSerializer.Deserialize<JsonElement>(current.Json) } });
        yield return Event(new { type = "STEP_STARTED", stepName = "compose" });
        await foreach (var operation in scenario.Simulate(prompt, token))
        {
            var valid = true;
            try { current = catalog.Apply(current, operation, data); }
            catch (FormatException) { valid = false; }
            if (!valid)
            {
                yield return Event(new { type = "RUN_ERROR", message = "Invalid UI operation." });
                yield break;
            }
            yield return Event(new { type = "CUSTOM", name = "mudmotion.operation", value = JsonSerializer.Deserialize<JsonElement>(operation) });
        }
        yield return Event(new { type = "STEP_FINISHED", stepName = "compose" });
        yield return Event(new { type = "RUN_FINISHED", threadId, runId });
    }
}

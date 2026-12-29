using System.Runtime.CompilerServices;
using System.Text.Json;
using Microsoft.Agents.AI;
using Microsoft.Extensions.AI;
using Synker.MudMotion.Generative;
using static Synker.MudMotion.MotionLanguage;

namespace Synker.MudMotion.Playground;

internal sealed class DemoConversation(GenerativeCatalog catalog, GenerationPolicy policy)
{
    private readonly List<string> prompts = [];
    public IReadOnlyList<string> Prompts => prompts;
    public void Reset() => prompts.Clear();

    public async Task RunAsync(DemoScenario example, string prompt, AIAgent? agent, GenerativeDocument previous,
        IReadOnlyDictionary<string, Series> data, Action<GenerativeDocument> render, CancellationToken token)
    {
        if (prompt.Length is < 1 or > 800)
            throw new FormatException(T("Enter 1 to 800 characters.", "Saisissez entre 1 et 800 caractères."));
        if (!policy.AllowTurn())
            throw new FormatException(T("Eight requests a minute at most. Wait a moment, then try again.", "Huit demandes par minute au maximum. Patientez un instant, puis réessayez."));
        var continuing = prompts.Count > 0;
        var start = continuing ? previous : catalog.Parse(JsonSerializer.Serialize(new
            { version = "1.0", id = example.Id, components = Array.Empty<object>() }), data);
        using var activity = GenerativeTelemetry.Source.StartActivity("ui.turn");
        activity?.SetTag("ui.simulation", agent == null);
        string? correction = null;
        for (var attempt = 0; attempt < 2; attempt++)
        {
            token.ThrowIfCancellationRequested();
            try
            {
                var operations = agent == null
                    ? Simulate(example, prompt, continuing ? start : null, token)
                    : Generate(agent, prompt, continuing ? start : null, data.Keys, correction, token);
                var frame = start;
                var count = 0;
                await foreach (var next in catalog.StreamAsync(start, operations, data, token))
                {
                    if (++count > catalog.MaxComponents * 2) throw new FormatException("Too many operations.");
                    frame = next;
                    render(next);
                }
                token.ThrowIfCancellationRequested();
                if (count == 0 || frame.Count == 0) throw new FormatException("No components returned.");
                prompts.Add(prompt);
                if (prompts.Count > 6) prompts.RemoveAt(0);
                return;
            }
            catch (FormatException error) when (agent != null && attempt == 0 && !token.IsCancellationRequested)
            {
                activity?.SetTag("ui.repair", true);
                correction = error.Message[..Math.Min(error.Message.Length, 200)];
                render(previous);
            }
        }
    }

    private IAsyncEnumerable<string> Generate(AIAgent agent, string prompt, GenerativeDocument? current,
        IEnumerable<string> keys, string? correction, CancellationToken token)
    {
        if (!policy.AllowProviderCall()) throw new InvalidOperationException("Provider quota reached.");
        var messages = current == null ? catalog.CreateMessages(prompt, keys)
            : catalog.ContinueMessages(current, prompts, prompt, keys);
        if (correction != null)
            messages = [.. messages, new ChatMessage(ChatRole.User,
                $"The last attempt was discarded. Regenerate from the original state. Validation error: {correction}")];
        return AgentStream.DecodeAsync(agent.RunStreamingAsync(messages, cancellationToken: token)
            .AsChatResponseUpdatesAsync(), catalog.MaxBytes, token);
    }

    private static async IAsyncEnumerable<string> Simulate(DemoScenario example, string prompt,
        GenerativeDocument? current, [EnumeratorCancellation] CancellationToken token)
    {
        bool Has(string words) => DemoScenario.Mentions(prompt, words);
        string Label(bool shown) => JsonSerializer.Serialize(new { op = "update", id = "compare",
            props = new { text = DemoScenario.CompareLabel(shown) } });
        string Put(string id, object component) => current?.Contains(id) == true
            ? JsonSerializer.Serialize(new { op = "replace", id, component })
            : JsonSerializer.Serialize(new { op = "add", component });
        // The page prefills this prompt, so it must work on every turn, not only the first.
        var suggested = prompt.Trim() == example.Prompt;
        var requested = DemoScenario.RequestedChart(prompt) ?? (suggested || current == null ? example.Chart : null);
        const string week = @"compar\w*|previous|précédente?s?";
        var hide = Has(@"(?:hide|remove|masque[rz]?|supprime[rz]?|retire[rz]?|enlève|enleve[rz]?|cache[rz]?)\s+(?:\w+\s+){0,2}(?:" + week + ")");
        var compare = !hide && Has(week);
        var details = Has("explore[rz]?|tables?|tableaux?|forms?|formulaires?|détails?|filtre[rsz]?");
        var shown = current?.Contains("prior") == true;
        var button = current == null || current.GetComponentType("compare") == "ActionButton";
        if (current == null)
        {
            await foreach (var change in example.Simulate(prompt, token)) yield return change;
        }
        else
        {
            await Task.Delay(250, token);
            if (requested != null) yield return Put("chart", example.Components(prompt)[2]);
            else if (hide && !shown && !details)
                throw new FormatException(T("No comparison to hide.", "Aucune comparaison à masquer."));
            else if (!hide && !compare && !details)
                throw new FormatException(T("Try “bar chart”, “donut”, “compare” or “table”.", "Essayez « barres », « anneau », « comparer » ou « tableau »."));
        }

        if (hide && shown)
        {
            yield return JsonSerializer.Serialize(new { op = "remove", id = "prior" });
            if (button) yield return Label(false);
        }
        else if (compare || shown && requested != null)
        {
            yield return Put("prior", example.Comparison(requested ?? current?.GetComponentType("chart")));
            if (button) yield return Label(true);
        }
        if (details)
        {
            var series = new { Values = example.Id, Labels = example.Id };
            var items = new { Items = example.Id };
            object Item(string id, object child) => new { id, type = "MudItem", props = new { md = 6 }, children = new[] { child } };
            yield return Put("details", new
            {
                id = "details", type = "MudPaper", props = new { }, children = new object[]
                {
                    new { id = "range", type = "MotionRangePreview", props = new { Label = example.Label }, data = series },
                    new { id = "rows", type = "MudDataGrid", props = new { Label = example.Label }, data = series },
                    new { id = "inputs", type = "MudGrid", props = new { }, children = new[]
                    {
                        Item("left", new { id = "pick", type = "MudSelect", props = new { Label = T("Start", "Début"), Required = false }, data = items }),
                        Item("right", new { id = "search", type = "MotionCombobox", props = new { Label = T("End", "Fin"), Required = false }, data = items })
                    }},
                    new { id = "comment", type = "MudTextField", props = new { Label = T("Notes", "Notes"), Required = false } }
                }
            });
        }
    }
}

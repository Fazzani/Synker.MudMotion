# Synker.MudMotion.Generative

Experimental package for Blazor on .NET 10. The host chooses the components, data and actions. A document specifies their order, presentation and bindings. The original Synker.MudMotion library stays independent of AI providers.

## Try it locally

Run `dotnet run --project src/Synker.MudMotion.Playground --urls http://127.0.0.1:5187` from the repository. Open [Generative UI](http://127.0.0.1:5187/generative) and choose API Monitoring, Business Analytics or DevOps Assistant. Each scenario uses fictional data. The simulator recognizes whole chart keywords in English and French, and refuses other requests after the first turn. Try “bar chart”, generate, then request “table” and “compare” in successive turns. Change the range or pick start and end labels. Ask to “hide the comparison” to remove it. The editor accepts a complete replacement document. An unapplied draft stays there while the preview changes, until you apply or discard it. Stop restores the previous document.

The Playground exposes its [JSON Schema](http://127.0.0.1:5187/generative/schema.json). This runtime catalog is independent of the larger documentation catalog at `/components.json`.

## Add it to an app

Follow the [MudMotion setup](https://github.com/Fazzani/Synker.MudMotion#quick-start) for MudBlazor, assets and interactive rendering. Then add the preview package, or reference the Generative project.

```sh
dotnet add package Synker.MudMotion.Generative --prerelease
```

In Program.cs register each capability explicitly.

```csharp
using Synker.MudMotion.Generative;

builder.Services.AddMudMotionGenerative(options =>
{
    options.AddMudBlazorComponents()
        .AddMudMotionCharts()
        .AddLayouts()
        .AddControls()
        .AddAction("refresh");
});
```

Use the injected catalog to create a validated document before rendering it. Bind the same series key to Values and Labels. Reparse the document with new data to refresh an existing view.

```razor
@using Synker.MudMotion.Generative
@inject GenerativeCatalog Catalog

<GenerativeView Document="_document" OnAction="Handle" />

@code {
    private GenerativeDocument _document = default!;
    private readonly Dictionary<string, Series> _data = new()
    {
        ["latency"] = new([42, 55, 39], ["Mon", "Tue", "Wed"])
    };

    protected override void OnInitialized() => _document = Catalog.Parse("""
        {
          "version": "1.0",
          "id": "api",
          "components": [
            {"id":"title","type":"Heading","props":{"text":"API performance"}},
            {"id":"line","type":"MotionLineChart","props":{"Label":"Latency (ms)"},
             "data":{"Values":"latency","Labels":"latency"}},
            {"id":"reload","type":"ActionButton","props":{"text":"Refresh"},"action":"refresh"}
          ]
        }
        """, _data);

    private void Handle(GenerativeAction action)
    {
        if (action.Name != "refresh") return;
        _data["latency"] = new([55, 39, 48], ["Tue", "Wed", "Thu"]);
        _document = Catalog.Parse(_document.Json, _data);
    }
}
```

### Components and limits

| Registration | Available types and fields |
| --- | --- |
| AddMudBlazorComponents | Heading, Text, Markdown and ActionButton take `props.text`. Markdown uses Markdig with raw HTML, links, automatic URLs and images disabled. Update text incrementally through operations. ActionButton requires an allowed `action` and appears only if actions are registered. |
| AddMudMotionCharts | MotionLineChart, MotionBarChart, MotionAreaChart, MotionDonutChart and MotionRankingChart take Label, optional MudBlazor Color and a named series. |
| AddLayouts | MudStack, MudRow, MudCard, MudPaper and MudGrid group a children array. A grid contains only MudItem nodes. Each item takes md from 1 to 12 and spans a full row on small screens. |
| AddControls | MudTextField, MudSelect and MotionCombobox take Label and Required. For the latter two, data.Items selects a series with unique labels. MudDataGrid and MotionRangePreview use the chart bindings. |
| AddControls | ThinkingStates takes Step (0–3), MotionProgress takes ProgressLabel and Value (0–100), SpinnerToCheck takes Title, Busy and Succeeded. |
| AddComponent&lt;T&gt; | Supply an alias and explicitly list required public scalar parameters of type string, bool, int or double. For example, `options.AddComponent<IncidentCard>("IncidentCard", "Title")`. |
| Playground only | SummaryMetrics reads the selected scenario's figures through a cascading parameter. The compare action toggles a second chart. |

The default limits are 64 components, 8 component levels and 24,000 UTF-8 bytes per document or operation. Configure MaxComponents, MaxDepth and MaxBytes at registration. Identifiers start with an ASCII letter and contain up to 64 letters, digits, dots, underscores or hyphens. Text is limited to 1,024 UTF-16 code units. Markdown whose quotes or lists are nested too deeply to render is refused. A series contains 1–128 finite observations with matching nonempty labels. Donut weights must be nonnegative. The validator also enforces unique component IDs, data availability and constraints that JSON Schema alone cannot check.

Identifiers are unique across the full tree. Each sibling list is ordered. A stable document ID, component ID and type preserve Blazor identity during updates and reordering. MotionPresence handles entry and exit. Unknown properties and invalid changes raise FormatException. Its message follows the UI culture (English or French) and names the line or the component. Handle the error and retain the last valid document. Custom components are trusted code. Audit how they use strings, especially URLs and raw markup. Check authorization and confirm sensitive operations on the server for every callback. A generated label or action name never grants permission. Only include series the current user can access.

If users edit the JSON in a Blazor Server page, raise SignalR's 32 KB message limit. Otherwise a long document drops the connection before validation can answer. The Playground sets `MaximumReceiveMessageSize` to 256 KB with `AddInteractiveServerComponents().AddHubOptions(...)`.

### Forms and layout

Use a container's children to nest components. The same document can mix controls, text and charts.

```json
{
  "version":"1.0","id":"monitor",
  "components":[
    {"id":"panel","type":"MudCard","props":{},"children":[
      {"id":"period","type":"MotionRangePreview","props":{"Label":"Period"},"data":{"Values":"latency","Labels":"latency"}},
      {"id":"table","type":"MudDataGrid","props":{"Label":"Latency"},"data":{"Values":"latency","Labels":"latency"}},
      {"id":"note","type":"MudTextField","props":{"Label":"Reason","Required":true}},
      {"id":"refresh","type":"ActionButton","props":{"text":"Refresh"},"action":"refresh"}
    ]}
  ]
}
```

The first range for a given series selects an inclusive interval for all its charts and tables. Use `@bind-Values` on GenerativeView with an `IReadOnlyDictionary<string, FieldValue>` for two-way state. Keys are component IDs. Text holds the selected or typed value. Start and End hold the range. Keep state scoped to one user and surface. Clear external state when switching surfaces. A failed submission focuses the first invalid field group. Supply `AuthorizeAction` as a server callback of type `Func<GenerativeAction,Task<bool>>`. Recheck business permissions, field validity and ownership in OnAction before writing data.

### Updates and AI

Apply a single operation with `Catalog.Apply(document, json, data)`. For streaming, iterate over `Catalog.StreamAsync(document, operations, data, cancellationToken)` where operations is an IAsyncEnumerable of complete JSON strings. Assign each returned document to the view and request a render. Each operation is atomic. An add can target a container by parent ID. Replace swaps the component and its subtree while retaining its ID.

```json
{"op":"add","component":{"id":"status","type":"Markdown","props":{"text":"Loading"}}}
{"op":"update","id":"status","props":{"text":"**Complete**"}}
{"op":"replace","id":"status","component":{"id":"status","type":"Text","props":{"text":"Ready"}}}
{"op":"remove","id":"status"}
```

Any Microsoft.Extensions.AI IChatClient can supply operations through `Catalog.GenerateAsync(client, prompt, data.Keys, cancellationToken)`. The model emits one component per line. The decoder buffers incomplete lines and turns complete components into add operations. The Playground uses Microsoft Agent Framework and an OpenAI-compatible Chat Completions client. For local development set these environment variables before starting the Playground.

| Variable | Value |
| --- | --- |
| DOTNET_ENVIRONMENT | Development |
| Generative__Provider | OpenAI (default), Azure or Ollama |
| Generative__Model | A model available to your account |
| Generative__ApiKey | A server-side secret, omitted for Ollama |
| Generative__Endpoint | OpenAI defaults to https://api.openai.com/v1. Azure requires a trusted OpenAI v1 URL such as https://RESOURCE.openai.azure.com/openai/v1/ and a deployment name as model. Ollama defaults to http://localhost:11434/v1. |

Select the model checkbox before entering a request. Example for a running local Ollama instance with an installed model:

```sh
DOTNET_ENVIRONMENT=Development Generative__Provider=Ollama Generative__Model=qwen3:8b dotnet run --project src/Synker.MudMotion.Playground
```

The initial request sends the schema, prompt and series names. Follow-ups include the last six prompts and current document, including any text added through the JSON editor. Avoid sensitive data. Host series values and typed form state stay local. Model-generated prose may contain inaccuracies. New conversation, scenario changes and provider changes reset the context. A malformed response triggers one fresh attempt from the previous document. Stop or final failure restores that document.

### Operations

The server permits 8 turns per circuit per minute and 20 model calls per process per minute, including retries. Each turn has 60 seconds. Each model call requests at most 4,096 output tokens. Public production mode only simulates responses. Set Generative__EnableComparison=false to reject comparison actions server-side. The demo has no user accounts. For a multi-instance paid service, add identity-based permissions, distributed quotas and billing controls.

The ActivitySource and Meter are named Synker.MudMotion.Generative. Activities cover turns and streams. Metrics include mudmotion.stream.frames, mudmotion.stream.first and mudmotion.stream.duration. Times use milliseconds. Set OTEL_EXPORTER_OTLP_ENDPOINT to enable server-side OTLP export. Prompts and values are excluded from these instruments.

### Protocol support

- [A2UI v0.9](https://github.com/google/A2UI/blob/main/specification/v0_9/json/server_to_client.json) uses the custom catalog identifier `github.com/Fazzani/Synker.MudMotion:generative-v1`. ToA2UI emits createSurface followed by updateComponents. FromA2UI resolves a root Column and nested item.* references. Both hosts must agree on component registrations and local data keys.
- Use one `new GenerativeCatalog.Surface(catalog, data)` per user and surface. Accept handles createSurface, full updateComponents snapshots, updateDataModel and deleteSurface. The Basic catalog subset handles Column, Row, Card, Text and a Button with a Text child and registered event. Text supports literal strings or object paths such as `{"path":"/user/name"}`. Paths use identifier segments. Agent model changes cannot write host series. Templates, media, dynamic functions, bidirectional model sharing and other Basic widgets are unsupported.
- [AG-UI](https://github.com/ag-ui-protocol/ag-ui/blob/main/docs/concepts/events.mdx) streams from `POST /generative/ag-ui?scenario=api` with JSON body `{"threadId":"one","runId":"r1","messages":[{"role":"user","content":"bar chart"}]}`. Other scenario IDs are sales and ops. This simulation endpoint accepts 60 requests per process per minute. It emits RUN_STARTED, STATE_SNAPSHOT, STEP_STARTED, CUSTOM operations, STEP_FINISHED and RUN_FINISHED. A validation failure emits RUN_ERROR. Disconnect to cancel. Use ReadAgUIAsync with the response stream and matching host series, or ApplyAgUI for a single `mudmotion.operation` event. Other agent-specific events are ignored.
- For MCP, build `dotnet build tools/Generative.Mcp -c Release`. Configure a stdio client to launch `dotnet` with the absolute path to `tools/Generative.Mcp/bin/Release/net10.0/Generative.Mcp.dll`. The tools return the schema, validate documents, apply operations, export A2UI and import A2UI. They use placeholder series for the names provided and cannot invoke business actions.

## Verification

Run `dotnet run --project tests/Generative` for the contract tests. With the Playground running and Playwright installed, run `node tests/playbook.cjs`. Set CHROME_BIN to a local Chromium executable if needed. Run `node tests/generative-agent.cjs <published-directory>` to check the agent path against a local Chat Completions fixture. No external model or account is required.

## Release

The package has its own version. A `v-generative-X.Y.Z-preview` tag publishes it once the tests pass, with a dependency on the latest stable Synker.MudMotion on NuGet.org. To build it locally, `Version` sets that dependency and `GenerativeVersion` the package:

```sh
dotnet pack src/Synker.MudMotion.Generative -c Release -p:Version=1.12.2 -p:GenerativeVersion=0.1.1-preview -o artifacts
```

The public Render service uses the repository Dockerfile, ASP.NET Core in Production, port 10000 and the /generative route. Keep provider credentials out of the public service. The [roadmap](https://github.com/Fazzani/Synker.MudMotion/blob/master/TODO.md) records publication and validation status separately.

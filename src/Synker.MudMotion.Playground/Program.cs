using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Agents.AI;
using Microsoft.Extensions.AI;
using Synker.MudMotion.Generative;
using Microsoft.AspNetCore.DataProtection;
using MudBlazor.Services;
using Synker.MudMotion.Playground;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseStaticWebAssets();
builder.Services.AddDataProtection().UseEphemeralDataProtectionProvider();
// The browser sends an edited field twice: SignalR's 32 KB would drop the connection before the size checks can answer.
builder.Services.AddRazorComponents().AddInteractiveServerComponents()
    .AddHubOptions(options => options.MaximumReceiveMessageSize = 256 * 1024);
builder.Services.AddMudServices();
builder.Services.AddMudMotionGenerative(options => options
    .AddMudBlazorComponents()
    .AddMudMotionCharts()
    .AddLayouts()
    .AddControls()
    .AddComponent<SummaryMetrics>("SummaryMetrics")
    .AddAction("compare"));

builder.Services.AddSingleton<ModelBudget>();
builder.Services.AddScoped<GenerationPolicy>();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddFixedWindowLimiter("stream", limiter =>
    {
        limiter.PermitLimit = 60;
        limiter.Window = TimeSpan.FromMinutes(1);
    });
});
var export = builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"] is { Length: > 0 };
builder.Services.AddOpenTelemetry()
    .WithMetrics(metrics =>
    {
        metrics.AddMeter(GenerativeTelemetry.Name);
        if (export) metrics.AddOtlpExporter();
    })
    .WithTracing(tracing =>
    {
        tracing.AddSource(GenerativeTelemetry.Name);
        if (export) tracing.AddOtlpExporter();
    });

// The hosted public Playground never has a paid model attached.
var settings = builder.Configuration.GetSection("Generative");
var provider = settings["Provider"] ?? "OpenAI";
var key = settings["ApiKey"];
if (builder.Environment.IsDevelopment() && settings["Model"] is { Length: > 0 } model &&
    (provider == "Ollama" || !string.IsNullOrWhiteSpace(key)))
{
    var endpoint = settings["Endpoint"] ?? provider switch
    {
        "OpenAI" => "https://api.openai.com/v1",
        "Ollama" => "http://localhost:11434/v1",
        _ => throw new InvalidOperationException("Set Generative__Endpoint to your Azure OpenAI v1 endpoint.")
    };
    var uri = new Uri(endpoint);
    if (uri.Scheme != "https" && !(uri.Scheme == "http" && uri.IsLoopback))
        throw new InvalidOperationException("Use HTTPS or a loopback model endpoint.");
    builder.Services.AddSingleton<IChatClient>(_ =>
    {
        var options = new OpenAI.OpenAIClientOptions { Endpoint = uri };
        var credential = new System.ClientModel.ApiKeyCredential(provider == "Ollama" ? "ollama" : key!);
        return new OpenAI.Chat.ChatClient(model, credential, options).AsIChatClient();
    });
    builder.Services.AddSingleton<AIAgent>(services => services.GetRequiredService<IChatClient>()
        .AsAIAgent(new ChatClientAgentOptions
        {
            Name = "MudMotion",
            ChatOptions = new ChatOptions { MaxOutputTokens = 4096 }
        }));
}

var app = builder.Build();
app.UseRequestLocalization(options =>
{
    options
        .SetDefaultCulture("en")
        .AddSupportedCultures("en", "fr")
        .AddSupportedUICultures("en", "fr");
    options.RequestCultureProviders =
    [
        new Microsoft.AspNetCore.Localization.CookieRequestCultureProvider(),
    ];
});
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/generative/ag-ui") &&
        context.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } limit)
        limit.MaxRequestBodySize = 32768;
    await next();
});
app.UseRateLimiter();
app.UseAntiforgery();
app.MapPost("/generative/ag-ui", DemoStream.Run)
    .RequireRateLimiting("stream");
app.MapStaticAssets();
app.MapGet("/generative/schema.json", (GenerativeCatalog catalog) => Results.Text(catalog.Schema, "application/schema+json"));

// Machine-readable catalog for AI agents, built from the components and their XML documentation.
var catalog = new Lazy<ComponentCatalog.Catalog>(ComponentCatalog.Build);
IResult CatalogText(Func<ComponentCatalog.Catalog, string> render, string contentType)
{
    try
    {
        return Results.Text(render(catalog.Value), contentType);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: 500);
    }
}
app.MapGet("/components.json", () =>
    CatalogText(ComponentCatalog.ToJson, "application/json; charset=utf-8")
);
app.MapGet("/llms.txt", () =>
    CatalogText(ComponentCatalog.ToLlmsText, "text/plain; charset=utf-8")
);
app.MapRazorComponents<App>().AddInteractiveServerRenderMode();
app.Run();

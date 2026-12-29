using System.Globalization;
using MudBlazor.Services;

// The Playground turns prerendering off: this host renders the package on the server, as a new Blazor app does.
CultureInfo.DefaultThreadCurrentCulture = CultureInfo.DefaultThreadCurrentUICulture = CultureInfo.GetCultureInfo("en");
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseStaticWebAssets();
builder.Services.AddRazorComponents();
builder.Services.AddMudServices();
builder.Services.AddScoped<Probe>();

var app = builder.Build();
app.MapGet("/probe", () => new { Probe.Created, Probe.Disposed });
app.UseWhen(context => context.Request.Path == "/", pages => pages.Use((context, next) =>
{
    context.RequestServices.GetRequiredService<Probe>();
    return next();
}));
app.UseAntiforgery();
app.MapStaticAssets();
app.MapRazorComponents<Ssr.App>();
app.Run();

/// <summary>Counts the request services that are created and released.</summary>
internal sealed class Probe : IDisposable
{
    private static int _created, _disposed;
    public Probe() => Interlocked.Increment(ref _created);
    public static int Created => _created;
    public static int Disposed => _disposed;
    public void Dispose() => Interlocked.Increment(ref _disposed);
}

using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;
using MudBlazor;

namespace Synker.MudMotion.Generative;

public static class Registration
{
    public static IServiceCollection AddMudMotionGenerative(this IServiceCollection services,
        Action<GenerativeOptions> configure)
    {
        var options = new GenerativeOptions();
        configure(options);
        return services.AddSingleton(new GenerativeCatalog(options));
    }
}

internal record Definition(Type Component, Dictionary<string, Type> Fields, string Need, bool Chart = false, bool Container = false, bool Choices = false);

public sealed class GenerativeOptions
{
    internal Dictionary<string, Definition> Types { get; } = [];
    internal HashSet<string> Actions { get; } = [];
    public int MaxComponents { get; set; } = 64;
    public int MaxDepth { get; set; } = 8;
    public int MaxBytes { get; set; } = 24_000;

    public GenerativeOptions AddMudBlazorComponents()
    {
        foreach (var name in new[] { "Heading", "Text", "Markdown", "ActionButton" })
            Types.Add(name, new(typeof(TextBlock), new() { ["text"] = typeof(string) }, name));
        return this;
    }

    public GenerativeOptions AddMudMotionCharts()
    {
        foreach (var type in new[] { typeof(MotionLineChart), typeof(MotionAreaChart),
            typeof(MotionBarChart), typeof(MotionDonutChart), typeof(MotionRankingChart) })
            Types.Add(type.Name, new(type, new()
            {
                ["Label"] = typeof(string), ["Color"] = typeof(Color),
                ["Labels"] = typeof(string[]), ["Values"] = typeof(double[])
            }, type.GetCustomAttribute<MotionCatalogAttribute>()!.Need, true));
        return this;
    }

    public GenerativeOptions AddLayouts()
    {
        foreach (var name in new[] { "MudGrid", "MudRow", "MudStack", "MudCard", "MudPaper", "MudItem" })
        {
            Dictionary<string, Type> fields = name == "MudItem" ? new() { ["md"] = typeof(int) } : [];
            Types.Add(name, new(typeof(BlockList), fields, name == "MudGrid"
                ? "Responsive grid with MudItem children." : "Group ordered children.", Container: true));
        }
        return this;
    }

    public GenerativeOptions AddControls()
    {
        foreach (var name in new[] { "MudTextField", "MudSelect", "MotionCombobox" })
            Types.Add(name, new(typeof(BoundControl), new() { ["Label"] = typeof(string), ["Required"] = typeof(bool) },
                "User input bound to the component id.", Choices: name != "MudTextField"));
        foreach (var name in new[] { "MudDataGrid", "MotionRangePreview" })
            Types.Add(name, new(typeof(BoundControl), new() { ["Label"] = typeof(string),
                ["Labels"] = typeof(string[]), ["Values"] = typeof(double[]) }, "Explore a host series.", Chart: true));
        Types.Add("ThinkingStates", new(typeof(ThinkingStates), new() { ["Step"] = typeof(int) }, "Processing stage 0–3."));
        Types.Add("SpinnerToCheck", new(typeof(SpinnerToCheck), new() { ["Title"] = typeof(string),
            ["Busy"] = typeof(bool), ["Succeeded"] = typeof(bool) }, "Show an operation status."));
        Types.Add("MotionProgress", new(typeof(MotionProgress), new() { ["ProgressLabel"] = typeof(string),
            ["Value"] = typeof(double) }, "Percentage from 0 to 100."));
        return this;
    }

    public GenerativeOptions AddAction(string name)
    {
        Actions.Add(GenerativeCatalog.Identifier(name));
        return this;
    }

    // Only host-selected, required scalar parameters are exposed to the document.
    public GenerativeOptions AddComponent<T>(string name, params string[] parameters) where T : IComponent
    {
        if (typeof(T).Assembly == typeof(TextBlock).Assembly || name is "ActionButton" or "Column"
            or "MudGrid" or "MudRow" or "MudItem" or "MudStack" or "MudPaper" or "MudCard" or "MudTextField"
            or "MudSelect" or "MotionCombobox" or "MudDataGrid" or "MotionRangePreview"
            or "ThinkingStates" or "SpinnerToCheck" or "MotionProgress")
            throw new ArgumentException("Reserved component.");
        var fields = new Dictionary<string, Type>();
        foreach (var key in parameters)
        {
            var property = typeof(T).GetProperty(key);
            if (property?.GetCustomAttribute<ParameterAttribute>() is null ||
                property.SetMethod?.IsPublic != true || key is "Style" or "Class" or "ChildContent" ||
                !new[] { typeof(string), typeof(int), typeof(bool), typeof(double) }.Contains(property.PropertyType))
                throw new ArgumentException($"Unsupported parameter {key}.");
            fields.Add(key, property.PropertyType);
        }
        Types.Add(GenerativeCatalog.Identifier(name), new(typeof(T), fields,
            typeof(T).GetCustomAttribute<MotionCatalogAttribute>()?.Need ?? name));
        return this;
    }
}

public sealed partial class GenerativeCatalog
{
    private readonly Dictionary<string, Definition> types;
    private readonly HashSet<string> actions;
    public int MaxComponents { get; }
    public int MaxDepth { get; }
    private readonly JsonSerializerOptions json;
    public int MaxBytes { get; }
    public string Schema { get; }

    public GenerativeCatalog(GenerativeOptions options)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(options.MaxComponents);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(options.MaxDepth);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(options.MaxBytes);
        types = new(options.Types);
        actions = new(options.Actions);
        if (actions.Count == 0) types.Remove("ActionButton");
        if (types.Count == 0) throw new ArgumentException("Register at least one component.");
        MaxBytes = options.MaxBytes;
        MaxComponents = options.MaxComponents;
        MaxDepth = options.MaxDepth <= 24 ? options.MaxDepth : throw new ArgumentOutOfRangeException(nameof(options.MaxDepth));
        json = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow,
            AllowDuplicateProperties = false,
            MaxDepth = 2 * MaxDepth + 10,
            RespectNullableAnnotations = true,
            RespectRequiredConstructorParameters = true,
            DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull
        };
        Schema = BuildSchema();
    }

    private const string Pattern = "^[a-zA-Z][a-zA-Z0-9._-]{0,63}$";
    internal static string Identifier(string? id) =>
        id is not null && !id.Contains('\n') && System.Text.RegularExpressions.Regex.IsMatch(id, Pattern)
        ? id : throw new FormatException(MotionLanguage.T($"Invalid identifier “{Short(id ?? "")}”.", $"Identifiant « {Short(id ?? "")} » non valide."));

    private static object Field(Type type)
    {
        if (type == typeof(Color)) return new { type = "string", @enum = Enum.GetNames<Color>() };
        if (type.IsArray) return new { type = "array", minItems = 1, maxItems = 128, items = Field(type.GetElementType()!) };
        if (type == typeof(string)) return new { type = "string", minLength = 1, maxLength = 1024 };
        if (type == typeof(bool)) return new { type = "boolean" };
        if (type == typeof(int)) return new { type = "integer", minimum = int.MinValue, maximum = int.MaxValue };
        return new { type = "number", minimum = -1e12, maximum = 1e12 };
    }

    private string BuildSchema()
    {
        var id = new { type = "string", pattern = Pattern };
        object Shape(Dictionary<string, object> properties, IEnumerable<string> required) =>
            new { type = "object", properties, required, additionalProperties = false };
        object Component(string name, Definition def)
        {
            var properties = new Dictionary<string, object> { ["id"] = id, ["type"] = new { @const = name, description = def.Need } };
            var props = def.Fields.Where(p => !p.Value.IsArray).ToDictionary(p => p.Key, p => Field(p.Value));
            if (def.Container)
                properties["children"] = new { type = "array", maxItems = MaxComponents,
                    items = new Dictionary<string, string> { ["$ref"] = "#/properties/components/items" } };
            if (name == "MudItem") props["md"] = new { type = "integer", minimum = 1, maximum = 12 };
            if (name == "ThinkingStates") props["Step"] = new { type = "integer", minimum = 0, maximum = 3 };
            if (name == "MotionProgress") props["Value"] = new { type = "number", minimum = 0, maximum = 100 };
            properties["props"] = Shape(props, props.Keys.Where(k => !def.Chart || k != "Color"));
            if (def.Chart) properties["data"] = Shape(new() { ["Values"] = id, ["Labels"] = id }, ["Values", "Labels"]);
            if (def.Choices) properties["data"] = Shape(new() { ["Items"] = id }, ["Items"]);
            if (name == "ActionButton") properties["action"] = new { @enum = actions };
            return Shape(properties, properties.Keys);
        }
        return JsonSerializer.Serialize(new Dictionary<string, object>
        {
            ["$schema"] = "https://json-schema.org/draft/2020-12/schema",
            ["type"] = "object", ["additionalProperties"] = false,
            ["required"] = new[] { "version", "id", "components" },
            ["properties"] = new
            {
                version = new { @const = "1.0" }, id,
                components = new { type = "array", maxItems = MaxComponents,
                    items = new { oneOf = types.Select(pair => Component(pair.Key, pair.Value)) } }
            }
        });
    }
}

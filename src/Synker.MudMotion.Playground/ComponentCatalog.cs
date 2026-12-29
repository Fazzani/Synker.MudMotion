using System.Globalization;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Microsoft.AspNetCore.Components;
using Synker.MudMotion;

namespace Synker.MudMotion.Playground;

/// <summary>Builds the machine-readable catalog of the library from its components, their [MotionCatalog] metadata and the XML documentation.</summary>
internal static partial class ComponentCatalog
{
    public const string DemoUrl = "https://mudblazor-transition.onrender.com/interactions";

    private static readonly Dictionary<string, string> Anchors = new()
    {
        ["actions"] = "#actions",
        ["gestures"] = "#gestes",
        ["charts"] = "#charts",
        ["controls"] = "#controles",
        ["layouts"] = "#layouts",
        ["surfaces"] = "#surfaces",
    };

    private static readonly JsonSerializerOptions Json = new()
    {
        WriteIndented = true,
        // The committed components.json must not depend on the operating system.
        NewLine = "\n",
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    public sealed record Parameter(
        string Name,
        string Type,
        string Description,
        string? Default,
        bool? Required
    );

    public sealed record Component(
        string Name,
        string Section,
        string Need,
        string Trigger,
        string? Demo,
        IReadOnlyList<Parameter> Parameters
    );

    public sealed record Feature(
        string Name,
        string Kind,
        string Need,
        string Trigger,
        string Usage
    );

    public sealed record Catalog(
        string Package,
        string Namespace,
        Setup Setup,
        string Demo,
        IReadOnlyList<Component> Components,
        IReadOnlyList<Feature> Features
    );

    public sealed record Setup(string Install, string Imports, string Stylesheet, string Script);

    private static readonly Feature[] Features =
    [
        new(
            "motion-surfaces",
            "css-class",
            "Animate native MudBlazor dialogs, menus, alerts, chips, tables, navigation, snackbars and form controls without changing their markup.",
            "Opening, closing, selection, value changes and validation failures of the native components",
            "Add class=\"motion-surfaces\" to a container or to body. Optional: load _content/Synker.MudMotion/surfaces.js as a module to move the navigation indicator and reorder rows."
        ),
        new(
            "motion-enter",
            "css-class",
            "Fade in content that Blazor inserts after loading, such as the result that replaces a MudSkeleton.",
            "Insertion into the DOM",
            "Add class=\"motion-enter\" to the element that appears."
        ),
        new(
            "--mt-* tokens",
            "css-custom-properties",
            "Change the pace of every effect in one place.",
            "Not applicable",
            "Override --mt-duration-press, --mt-duration-hover, --mt-duration-enter, --mt-duration-exit, --mt-duration-layout, --mt-ease-out, --mt-ease-in, --mt-ease-in-out, --mt-ease-spring or --mt-shift on :root or a container."
        ),
    ];

    /// <summary>Builds the catalog. Throws when a public component lacks [MotionCatalog] or a parameter lacks a summary.</summary>
    public static Catalog Build()
    {
        var assembly = typeof(MotionComponentBase).Assembly;
        var docs = LoadDocs(assembly);
        var problems = new List<string>();
        var components = new List<Component>();
        var previousCulture = CultureInfo.CurrentUICulture;
        // Defaults use the English labels.
        CultureInfo.CurrentUICulture = CultureInfo.InvariantCulture;
        try
        {
            foreach (
                var definition in assembly
                    .GetExportedTypes()
                    .Where(t =>
                        t.IsClass && !t.IsAbstract && typeof(IComponent).IsAssignableFrom(t)
                    )
                    .OrderBy(t => t.Name, StringComparer.Ordinal)
            )
            {
                // Generic components are documented from their definition and instantiated with string items.
                var type = definition.IsGenericTypeDefinition
                    ? definition.MakeGenericType(typeof(string))
                    : definition;
                var name = definition.IsGenericTypeDefinition
                    ? definition.Name[..definition.Name.IndexOf('`')]
                    : definition.Name;
                var meta = definition.GetCustomAttribute<MotionCatalogAttribute>();
                if (meta is null)
                {
                    problems.Add($"{name} has no [MotionCatalog] attribute.");
                    continue;
                }
                var instance = Activator.CreateInstance(type);
                var parameters = new List<Parameter>();
                foreach (
                    var property in definition
                        .GetProperties(BindingFlags.Public | BindingFlags.Instance)
                        .Where(p =>
                            p.IsDefined(typeof(ParameterAttribute), true)
                            && p.DeclaringType?.Assembly == assembly
                        )
                        .OrderBy(p => p.MetadataToken)
                )
                {
                    var key = $"P:{property.DeclaringType!.FullName}.{property.Name}";
                    if (!docs.TryGetValue(key, out var description))
                    {
                        problems.Add($"{name}.{property.Name} has no XML summary.");
                        continue;
                    }
                    parameters.Add(
                        new(
                            property.Name,
                            TypeName(property.PropertyType),
                            description,
                            DefaultValue(type.GetProperty(property.Name)!, instance),
                            property.IsDefined(typeof(EditorRequiredAttribute), true) ? true : null
                        )
                    );
                }
                components.Add(
                    new(
                        name,
                        meta.Section,
                        meta.Need,
                        meta.Trigger,
                        name == nameof(MotionTagInput) ? DemoUrl + "#tag-input"
                            : Anchors.TryGetValue(meta.Section, out var anchor) ? DemoUrl + anchor : null,
                        parameters
                    )
                );
            }
        }
        finally
        {
            CultureInfo.CurrentUICulture = previousCulture;
        }
        if (problems.Count > 0)
            throw new InvalidOperationException(
                "Incomplete component catalog:\n" + string.Join('\n', problems)
            );

        return new(
            "Synker.MudMotion",
            "Synker.MudMotion",
            new(
                "dotnet add package Synker.MudMotion",
                "@using Synker.MudMotion",
                "_content/Synker.MudMotion/transition.css",
                "_content/Synker.MudMotion/transition.js (type=\"module\")"
            ),
            DemoUrl,
            components,
            Features
        );
    }

    public static string ToJson(Catalog catalog) => JsonSerializer.Serialize(catalog, Json) + "\n";

    /// <summary>Renders the catalog as llms.txt: a Markdown index for language models.</summary>
    public static string ToLlmsText(Catalog catalog)
    {
        var text = new StringBuilder();
        text.AppendLine("# MudMotion").AppendLine();
        text.AppendLine(
                "> Animated Razor components and CSS classes for MudBlazor 9 on .NET 10. They read the active MudBlazor theme, respect prefers-reduced-motion and keep the native accessible markup."
            )
            .AppendLine();
        text.AppendLine(
                $"Install with `{catalog.Setup.Install}`, add `{catalog.Setup.Imports}`, then load `{catalog.Setup.Stylesheet}` and `{catalog.Setup.Script}` after the MudBlazor assets. Every component has an `Effects` parameter, and `MotionScope Effects=\"false\"` turns motion off for a subtree."
            )
            .AppendLine();
        text.AppendLine("## Catalog").AppendLine();
        text.AppendLine(
                "- [components.json](https://mudblazor-transition.onrender.com/components.json): every component with its need, trigger, parameters, types and defaults. The lists below leave out optional `…Label` and `…Text` parameters"
            )
            .AppendLine();
        foreach (
            var section in catalog
                .Components.GroupBy(c => c.Section)
                .OrderBy(g => g.Key, StringComparer.Ordinal)
        )
        {
            text.AppendLine($"## Components: {section.Key}").AppendLine();
            foreach (var component in section)
            {
                var link = component.Demo is null
                    ? component.Name
                    : $"[{component.Name}]({component.Demo})";
                text.AppendLine($"- {link}: {component.Need} Starts on: {component.Trigger}.");
                var parameters = component.Parameters.Where(p =>
                    p.Required == true
                    || !p.Name.EndsWith("Label", StringComparison.Ordinal)
                        && !p.Name.EndsWith("Text", StringComparison.Ordinal)
                );
                text.AppendLine(
                    $"  Parameters: {string.Join(", ", parameters.Select(p => $"`{p.Name}` ({p.Type})"))}."
                );
            }
            text.AppendLine();
        }
        text.AppendLine("## CSS features").AppendLine();
        foreach (var feature in catalog.Features)
            text.AppendLine($"- `{feature.Name}`: {feature.Need} {feature.Usage}");
        text.AppendLine();
        text.AppendLine("## Optional").AppendLine();
        text.AppendLine(
            "- [README](https://github.com/Fazzani/Synker.MudMotion/blob/master/README.md): setup, examples and integration notes"
        );
        return text.ToString().ReplaceLineEndings("\n");
    }

    private static Dictionary<string, string> LoadDocs(Assembly assembly)
    {
        var path = Path.ChangeExtension(assembly.Location, ".xml");
        if (!File.Exists(path))
            throw new InvalidOperationException($"Missing XML documentation file {path}.");
        return XDocument
            .Load(path)
            .Descendants("member")
            .Where(member => member.Element("summary") is not null)
            .ToDictionary(
                member => (string)member.Attribute("name")!,
                member => Plain(member.Element("summary")!)
            );
    }

    private static string Plain(XElement summary)
    {
        var text = new StringBuilder();
        foreach (var node in summary.Nodes())
        {
            text.Append(
                node switch
                {
                    XText value => value.Value,
                    XElement { Name.LocalName: "c" } code => $"`{code.Value}`",
                    XElement { Name.LocalName: "see" } see =>
                        $"`{((string?)see.Attribute("cref") ?? "").Split('.')[^1]}`",
                    XElement other => other.Value,
                    _ => "",
                }
            );
        }
        return Spaces().Replace(text.ToString(), " ").Trim();
    }

    private static string? DefaultValue(PropertyInfo property, object? instance)
    {
        var value = property.GetValue(instance);
        return value switch
        {
            null or RenderFragment or Delegate => null,
            string s when s.Length == 0 || s.StartsWith('<') => null,
            string s => s,
            bool b => b ? "true" : "false",
            Enum e => $"{e.GetType().Name}.{e}",
            IFormattable number => number.ToString(null, CultureInfo.InvariantCulture),
            _ when value.GetType().Name.StartsWith("EventCallback", StringComparison.Ordinal) =>
                null,
            _ => null,
        };
    }

    private static string TypeName(Type type)
    {
        if (type.IsArray)
            return TypeName(type.GetElementType()!) + "[]";
        if (Nullable.GetUnderlyingType(type) is { } inner)
            return TypeName(inner) + "?";
        if (type.IsGenericType)
        {
            var name = type.Name[..type.Name.IndexOf('`')];
            return $"{name}<{string.Join(", ", type.GetGenericArguments().Select(TypeName))}>";
        }
        return type switch
        {
            _ when type == typeof(string) => "string",
            _ when type == typeof(bool) => "bool",
            _ when type == typeof(int) => "int",
            _ when type == typeof(long) => "long",
            _ when type == typeof(double) => "double",
            _ when type == typeof(object) => "object",
            _ => type.Name,
        };
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}

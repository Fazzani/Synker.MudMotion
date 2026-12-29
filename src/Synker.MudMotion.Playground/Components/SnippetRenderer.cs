using System.Text.Json;
using System.Xml;
using System.Xml.Linq;
using Microsoft.AspNetCore.Components;
using Synker.MudMotion;
using static Synker.MudMotion.MotionLanguage;

namespace Synker.MudMotion.Playground;

internal static class SnippetRenderer
{
    private static readonly Dictionary<string, Type> Components = typeof(LikeButton)
        .Assembly.GetExportedTypes()
        .Where(type =>
            !type.IsAbstract
            && !type.IsGenericTypeDefinition
            && type.IsSubclassOf(typeof(ComponentBase))
            && type != typeof(CopyCodeButton)
        )
        .Concat([
            typeof(MudButton),
            typeof(MudIconButton),
            typeof(MudIcon),
            typeof(MudBadge),
            typeof(MudPaper),
            typeof(MudText),
            typeof(MudAlert),
            typeof(MudStack),
            typeof(MudTabPanel),
            typeof(MudRating),
            typeof(MudForm),
            typeof(MudSkeleton),
            typeof(RepositoryPicker),
            typeof(StoreMenu),
            typeof(CourierStack),
            typeof(ToastExample),
            typeof(DeliveryTeam),
            typeof(GuestList),
            typeof(SidebarToggle),
            typeof(TableBooking),
            typeof(ResizerExample),
            typeof(BoardExample),
            typeof(TreeExample),
            typeof(SwapExample),
            typeof(AgentActivityExample),
        ])
        .Select(type => (type.Name, type))
        // Generic native controls use the value type of the examples.
        .Concat([
            ("MudCheckBox", typeof(MudCheckBox<bool>)),
            ("MudRadioGroup", typeof(MudRadioGroup<string>)),
            ("MudRadio", typeof(MudRadio<string>)),
            ("MudSlider", typeof(MudSlider<int>)),
            ("MudTextField", typeof(MudTextField<string>)),
            ("MotionCombobox", typeof(MotionCombobox<string>)),
        ])
        .ToDictionary(entry => entry.Item1, entry => entry.Item2);

    // Plain text that native components render as text, never as markup, styles or links.
    private static readonly HashSet<string> TextParameters =
    [
        "Label",
        "HelperText",
        "Placeholder",
        "RequiredError",
        "Value",
        "Title",
    ];

    public static RenderFragment Parse(string code)
    {
        if (code.Length > 8000)
            throw new FormatException(
                T(
                    "The code exceeds the 8,000-character limit.",
                    "Limite de 8 000 caractères dépassée."
                )
            );
        using var reader = XmlReader.Create(
            new StringReader($"<root>\n{code}\n</root>"),
            new XmlReaderSettings
            {
                DtdProcessing = DtdProcessing.Prohibit,
                XmlResolver = null,
                IgnoreComments = true,
                IgnoreWhitespace = true,
            }
        );
        var root = XElement.Load(reader);
        if (!root.HasElements || root.Descendants().Take(65).Count() > 64)
            throw new FormatException(
                T("Enter between 1 and 64 elements.", "Saisissez entre 1 et 64 éléments.")
            );
        return Children(root, 0);
    }

    private static RenderFragment Children(XElement parent, int depth)
    {
        if (depth > 8)
            throw new FormatException(
                T("Use at most eight levels of nesting.", "Huit niveaux d’imbrication maximum.")
            );
        var fragments = new List<RenderFragment>();
        foreach (var node in parent.Nodes())
        {
            if (node is XText text)
            {
                fragments.Add(b => b.AddContent(0, text.Value));
                continue;
            }
            if (
                node is not XElement element
                || !Components.TryGetValue(element.Name.ToString(), out var type)
            )
                throw new FormatException(
                    T(
                        "Use a tag from the library or a supported MudBlazor component.",
                        "Utilisez une balise de la bibliothèque ou un composant MudBlazor pris en charge."
                    )
                );

            var parameters = new Dictionary<string, object>();
            foreach (var attribute in element.Attributes())
            {
                var name = attribute.Name.ToString();
                if (name == "aria-label" && type.GetProperty("UserAttributes") is not null)
                {
                    parameters[name] = attribute.Value;
                    continue;
                }
                var property = type.GetProperty(name);
                if (property is null || !property.IsDefined(typeof(ParameterAttribute), true))
                    throw new FormatException(
                        T(
                            $"Unknown parameter {name} on {type.Name}.",
                            $"Paramètre {name} inconnu sur {type.Name}."
                        )
                    );
                // Native components can interpret strings as markup, styles or links.
                if (
                    property.PropertyType == typeof(string)
                    && property.DeclaringType?.Assembly == typeof(MudButton).Assembly
                    && name == "Class"
                    && System.Text.RegularExpressions.Regex.IsMatch(
                        attribute.Value,
                        "^[A-Za-z0-9 _-]{0,120}$"
                    )
                )
                {
                    parameters[name] = attribute.Value;
                    continue;
                }
                if (
                    property.PropertyType == typeof(string)
                    && (
                        property.DeclaringType?.Assembly == typeof(MudButton).Assembly
                        || name == "Style"
                        || name.EndsWith("Icon", StringComparison.Ordinal)
                    )
                    && !(type == typeof(MudTabPanel) && name == nameof(MudTabPanel.Text))
                    && !TextParameters.Contains(name)
                )
                {
                    var icon = attribute.Value.TrimStart('@').Split('.');
                    if (
                        !name.EndsWith("Icon", StringComparison.Ordinal)
                        || icon is not ["Icons", "Material", "Outlined", var field]
                        || typeof(Icons.Material.Outlined).GetField(field)?.GetValue(null)
                            is not string path
                    )
                        throw new FormatException(
                            T(
                                $"Parameter {name} is unsupported.",
                                $"Paramètre {name} non pris en charge."
                            )
                        );
                    parameters[name] = path;
                    continue;
                }
                parameters[name] = Parameter(property.PropertyType, attribute.Value);
            }
            CheckSize(type, parameters);
            // Unlike the other native controls, an unbound group returns to Value whenever the example renders again.
            if (type == typeof(MudRadioGroup<string>))
                parameters[nameof(MudRadioGroup<string>.ValueChanged)] = EventCallback.Factory.Create<string>(
                    new object(), value => parameters[nameof(MudRadioGroup<string>.Value)] = value);
            if (element.FirstNode is not null)
            {
                if (type.GetProperty("ChildContent")?.PropertyType != typeof(RenderFragment))
                    throw new FormatException(
                        T(
                            $"{type.Name} does not accept child content.",
                            $"{type.Name} n’accepte pas de contenu enfant."
                        )
                    );
                parameters["ChildContent"] = Children(element, depth + 1);
            }
            fragments.Add(b =>
            {
                b.OpenComponent(0, type);
                b.AddMultipleAttributes(1, parameters);
                b.CloseComponent();
            });
        }
        return b =>
        {
            foreach (var fragment in fragments)
                b.AddContent(0, fragment);
        };
    }

    // Each star and each tick mark is an element that the server renders and keeps in memory.
    private static void CheckSize(Type type, Dictionary<string, object> parameters)
    {
        long Number(string name, int fallback) =>
            parameters.TryGetValue(name, out var value) ? (int)value : fallback;
        if (type == typeof(MudRating) && Number(nameof(MudRating.MaxValue), 5) is < 1 or > 20)
            throw new FormatException(
                T("MaxValue accepts 1 to 20 stars.", "MaxValue accepte de 1 à 20 étoiles.")
            );
        if (
            type != typeof(MudSlider<int>)
            || parameters.GetValueOrDefault(nameof(MudSlider<int>.TickMarks)) is not true
        )
            return;
        var step = Number(nameof(MudSlider<int>.Step), 1);
        var range = Number(nameof(MudSlider<int>.Max), 100) - Number(nameof(MudSlider<int>.Min), 0);
        if (step < 1 || range / step > 100)
            throw new FormatException(
                T(
                    "Use at most 100 tick marks. Increase Step or reduce the range.",
                    "Limite de 100 graduations dépassée. Augmentez Step ou réduisez l’intervalle."
                )
            );
    }

    private static object Parameter(Type type, string value)
    {
        type = Nullable.GetUnderlyingType(type) ?? type;
        if (type == typeof(string))
            return value;
        // Accept literal Razor collections only. Never compile an editor expression.
        var strings = type == typeof(string[]) || type == typeof(IReadOnlyCollection<string>);
        if (
            (type == typeof(double[]) || strings)
            && value.StartsWith("@([", StringComparison.Ordinal)
            && value.EndsWith("])", StringComparison.Ordinal)
        )
        {
            try
            {
                var json = value[2..^1];
                if (
                    type == typeof(double[])
                    && JsonSerializer.Deserialize<double[]>(json) is { Length: <= 128 } numbers
                    && numbers.All(double.IsFinite)
                )
                    return numbers;
                if (
                    strings
                    && JsonSerializer.Deserialize<string[]>(json) is { Length: <= 128 } labels
                    && labels.All(label => label is not null)
                )
                    return labels;
            }
            catch (JsonException)
            {
                throw new FormatException(
                    T(
                        "Check the chart values and labels.",
                        "Vérifiez les valeurs et les libellés du graphique."
                    )
                );
            }
        }
        if (type == typeof(bool) && bool.TryParse(value, out var flag))
            return flag;
        if (type == typeof(int) && int.TryParse(value, out var number))
            return number;
        if (
            type == typeof(double)
            && double.TryParse(
                value,
                System.Globalization.NumberStyles.Float,
                System.Globalization.CultureInfo.InvariantCulture,
                out var numberValue
            )
            && double.IsFinite(numberValue)
        )
            return numberValue;
        if (type.IsEnum)
        {
            var name = value.TrimStart('@');
            if (name.StartsWith(type.Name + ".", StringComparison.Ordinal))
                name = name[(type.Name.Length + 1)..];
            if (Enum.IsDefined(type, name))
                return Enum.Parse(type, name);
        }
        throw new FormatException(
            T($"Invalid value for {type.Name}.", $"Valeur incorrecte pour {type.Name}.")
        );
    }
}

namespace Synker.MudMotion.Playground;

public partial class Preview
{
    private bool _dark = true;

#if STORELOCATOR_THEME
    private static bool HasBackOfficeTheme => true;
    private static MudTheme PreviewTheme => Up.France.ODI.StoreLocator.BO.Styling.AppTheme.Theme;
#else
    private static bool HasBackOfficeTheme => false;
    private static MudTheme PreviewTheme { get; } = new()
    {
        PaletteDark = new PaletteDark
        {
            Background = "#101519", Surface = "#20282e",
            Primary = "#ffb34e", PrimaryContrastText = "#241807",
            Secondary = "#ffa38e", SecondaryContrastText = "#271412",
            Tertiary = "#78d8ce", TertiaryContrastText = "#09221f",
            TextPrimary = "#fbfaf8", TextSecondary = "#d2d5d7", ActionDefault = "#d6d9db",
            Error = "#ff9a8f", ErrorContrastText = "#2d0a06", ErrorDarken = "#ffb3aa",
            Info = "#7cc4ff", InfoContrastText = "#06202f", InfoDarken = "#a3d5ff",
            Divider = "#ffffff24", LinesDefault = "#ffffff45", LinesInputs = "#ffffff75"
        },
        PaletteLight = new PaletteLight
        {
            Background = "#f5f6f7", Surface = "#ffffff",
            Primary = "#8d4409", Secondary = "#9c3952", Tertiary = "#006b68",
            Error = "#b3261e", ErrorDarken = "#8f1d17", Info = "#0b5f9e", InfoDarken = "#094b7d",
            TextPrimary = "#182126", TextSecondary = "#455059", ActionDefault = "#48545d"
        },
        LayoutProperties = new LayoutProperties { DefaultBorderRadius = "12px" }
    };
#endif
}

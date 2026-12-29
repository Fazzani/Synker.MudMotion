# MudMotion documentation

[Generative UI preview](generative.md) · Local scenarios, JSON contract, AI configuration and protocol adapters.

[Back to MudMotion](../README.md)

[![CI and releases](https://github.com/Fazzani/Synker.MudMotion/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Fazzani/Synker.MudMotion/actions/workflows/ci.yml)
[![NuGet](https://img.shields.io/nuget/v/Synker.MudMotion?logo=nuget&label=NuGet)](https://www.nuget.org/packages/Synker.MudMotion/)
[![MIT License](https://img.shields.io/badge/license-MIT-218739)](https://github.com/Fazzani/Synker.MudMotion/blob/master/LICENSE)
[![Latest release](https://img.shields.io/github/v/release/Fazzani/Synker.MudMotion?logo=github&color=2563eb)](https://github.com/Fazzani/Synker.MudMotion/releases/latest)
[![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet)](https://dotnet.microsoft.com/download/dotnet/10.0)
[![MudBlazor 9.16.0](https://img.shields.io/badge/MudBlazor-9.16.0-594AE2)](https://www.nuget.org/packages/MudBlazor/9.16.0)
[![Live demo on Render](https://img.shields.io/badge/Demo-Render-17634b?logo=render&logoColor=white)](https://mudblazor-transition.onrender.com/interactions)

Animated Razor components for MudBlazor. Slide a highlight between tabs, turn a spinner into a checkmark, or tilt a card as the pointer moves. Components use your MudBlazor theme and respect reduced motion preferences.

**[Try the live examples](https://mudblazor-transition.onrender.com/interactions)** · [Setup guide](https://mudblazor-transition.onrender.com/) · [Install](#install-the-nuget-package) · [Component catalog](#component-catalog) · [Local development](#local-development)

## Install the NuGet package

Run this command in your **.NET 10** Blazor project directory to install [Synker.MudMotion](https://www.nuget.org/packages/Synker.MudMotion/).

```shell
dotnet add package Synker.MudMotion
```

<details>
<summary>Reference a local clone of the Razor project</summary>

If you’re working on the library alongside your app, use a project reference instead of the package. Adjust the path to your checkout.

```shell
dotnet add reference ../Synker.MudMotion/src/Synker.MudMotion/Synker.MudMotion.csproj
```

</details>

If you use `Synker.MudBlazor.Transition`, replace that package reference with `Synker.MudMotion`. Change imports from `MudBlazor.Transitions` to `Synker.MudMotion` in Razor and C# and update asset URLs from `_content/MudBlazor.Transition/` to `_content/Synker.MudMotion/`.

## Configure MudBlazor

1. In `Program.cs`, register MudBlazor with `builder.Services.AddMudServices()` and map static assets with `app.MapStaticAssets()`. Enable interactive rendering for your components. The [setup guide](https://mudblazor-transition.onrender.com/) includes a complete interactive server example.
2. Add `MudThemeProvider` and `MudPopoverProvider` once in your interactive layout. Import both namespaces in `_Imports.razor`.

```razor
@using MudBlazor
@using Synker.MudMotion
```

3. In `App.razor`, load the stylesheet and module after their MudBlazor counterparts.

```html
<!-- In <head> -->
<link rel="stylesheet" href="_content/Synker.MudMotion/transition.css" />

<!-- Before </body> -->
<script type="module" src="_content/Synker.MudMotion/transition.js"></script>
```

4. Add a component to an interactive page. In this example, the switch controls whether the highlight slides between tabs.

```razor
<MotionSwitch @bind-Value="_effects" Label="Animations" />
<MotionTabs Effects="_effects"
            FirstTab="Hours" FirstContent="Monday to Friday, 9 am to 6 pm."
            SecondTab="Directions" SecondContent="Use the entrance on Market Square."
            ThirdTab="Contact" ThirdContent="Reception is on the ground floor." />

@code {
    private bool _effects = true;
}
```

## Try a component

Open [Buttons and forms](https://mudblazor-transition.onrender.com/interactions#controles), select **Code** under **Shimmer text**, and change `DurationMs="2400"` to `DurationMs="4000"`. Select **Start shimmer** to see the slower animation. **Copy code** copies your edited example.

```razor
<ShimmerText DurationMs="4000" Repeat="true" AutoPlay="false"
             PlayLabel="Start shimmer" PauseLabel="Pause">
    Preparing the next step
</ShimmerText>
```

The preview accepts components from the catalog, literal parameter values, and selected MudBlazor tags. If an edit fails, the last valid preview stays visible. Edits last until you leave or reload the page, and the controls beside an example only change their own parameter. To add C# event handlers or `@bind` expressions, copy the snippet into your Razor project.

The site opens in English. Choose **FR** for French or use the sun and moon button to change the theme. Your browser remembers both settings.

> The free demo may take about a minute to start after a period of inactivity. Apps using the library run independently of the demo server.

## Component catalog

Use the names below as Razor tags. Durations are in milliseconds. Each section links to its interactive examples.

### [Actions and loading](https://mudblazor-transition.onrender.com/interactions#actions)

| Component | Effect | Useful parameters |
| --- | --- | --- |
| `GetProButton` | A gradient glows along the edge and pulses inward on press | `Size`, `OrbitDurationMs`, `OnClick` |
| `GooeyPlusMenu` | Three actions fan out from the plus button | `Color`, `OnAction`, icons and labels |
| `SpinnerToCheck` | A spinning ring turns into a green checkmark, or a red cross on failure | `Busy`, `Succeeded`, `OnRun`, `OnCancel`, `ErrorLabel`, `DurationMs` |
| `MotionMascot` | Motte uses the [Bot Avatars](https://libraries.dev/bots) Canvas renderer (MIT). Load `transition.js` and provide a separate accessible status label. | `State` (`MascotState.Idle`, `Working`, `Sleeping`, `Success`, `Error`), `Shape` (18 silhouettes, `MascotShape.Pebble` by default), `Texture` (`MascotTexture.Fabric`, `Plastic`, `Smooth`, `Crisp`, `Flat`), `Color` (`Color.Default` preserves the shape’s color), `Size` (96 px by default), `Effects` |
| `ThinkingStates` | A shimmer follows three stages of progress | `Busy`, `Step`, `Succeeded`, `OnRun`, `OnCancel`, `StateDurationMs` |
| `ConfettiBurst` | Confetti arcs over the button as it bounces | `ParticleCount`, `BurstDurationMs`, `OnBurst` |
| `MotionCopyButton` | The icon turns into a check once the text is copied, then comes back | `Text`, `OnCopy`, `Label`, `CopiedLabel`, `ErrorLabel`, `Icon`, `CopiedIcon`, `ViewBox`, `ResetAfterMs` |
| `MatrixDotLoader` | A 4 × 4 dot matrix cycles through four patterns; `Failed` stops it in the error color | `Pattern`, `CycleDurationMs`, `Loading`, `Failed`, `ShowControls`, `ShowStatus` |

### [Charts and scroll reveals](https://mudblazor-transition.onrender.com/interactions#charts)

The bike share example connects a date range to daily trips, station rankings and bike types. The figures are fictional. All charts use `double[] Values`, `string[] Labels`, `Label`, `Color` and `Effects`. The playbook sets a local palette. Applications inherit their own MudBlazor theme.

| Component | Interaction |
| --- | --- |
| `MotionReveal` | Animate `ChildContent` on viewport entry. `Transition` accepts `Fade`, `SlideUp`, `SlideLeft`, `Scale` or `BlurIn`. Set `Once="false"` to replay on re-entry and `StaggerMs` to delay successive direct children. |
| `MotionLineChart`, `MotionAreaChart` | Trace a series and highlight its points. The area fades toward zero. |
| `MotionBarChart` | Grow bars from zero and compare positive or negative values. |
| `MotionDonutChart` | Show the total and the share of each category. Negative weights count as zero. |
| `MotionRankingChart` | Animate rank changes. Keep each category at a stable input position when updating its value. |
| `MotionRangePreview` | Drag the handles on the rail below the plot. The preview follows the pointer locally and commits on release. Keyboard changes commit immediately. `@bind-Start` and `@bind-End` select inclusive, zero-based indices through `StartChanged` and `EndChanged`. |

```razor
<MotionReveal Transition="RevealTransition.SlideUp">
    <MotionAreaChart Label="Daily trips" Values="trips[start..(end + 1)]" Labels="days[start..(end + 1)]" />
</MotionReveal>
<MotionRangePreview Label="Days" Values="trips" Labels="days" @bind-Start="start" @bind-End="end" />

@code {
    private readonly double[] trips = [179, 246, 207, 313, 252, 383, 287];
    private readonly string[] days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    private int start;
    private int end = 4;
}
```

Hover or tap a value to inspect it. Focus a line, area, bar or donut chart and use Left, Right, Home or End to move between observations. Escape dismisses the tooltip. Load `transition.js` for tooltips and viewport entry. Without JavaScript, the chart and its labels remain visible. `MotionScope`, `Effects="false"` and reduced motion keep values visible without the entrance animation.

### [Gestures and counters](https://mudblazor-transition.onrender.com/interactions#gestes)

| Component | Effect | Useful parameters |
| --- | --- | --- |
| `NotificationBell` | The bell rings on arrival and the badge updates or fades out at zero | `Count`, `OnClick`, `ArrivalVersion`, `Compact`, `Label`, `MaxBadgeCount` |
| `SpinningCounter` | Reels expand to fit any nonnegative `int`. `MinDigits` pads with zeros (default 3, range 1–10). The optional button draws from 0 to 999. | `Value`, `InitialValue`, `MinDigits`, `ButtonText` |
| `MorphIconButton` | The menu lines rotate into a cross | `Open`, `Color`, `Label` |
| `MorphIcon` | One line icon turns into another inside a button you already have | `Active`, `Path`, `ActivePath`, `Frame`, `ViewBox`, `StrokeWidth`, `Class` |
| `MorphButton` | One button shrinks into a progress ring, then opens on the result of its action. `IconOnly` gives a compact icon button | `Label`, `BusyLabel`, `DoneLabel`, `ErrorLabel`, `Icon`, `ViewBox`, `IconOnly`, `Busy`, `Succeeded`, `ResetAfterMs`, `OnClick`, `OnReset`, `Color`, `Variant`, `Size`, `ButtonType`, `Disabled`, `Class`, `Style` |
| `LikeButton` | The heart fills and releases particles | `Liked`, `Variant`, `Color`, `ChildContent` |
| `PhysicsDragDrop` | A tile moves between two zones and springs back on release | `ChildContent`, zone labels |
| `TiltCard` | A 3D tilt and a highlight follow the pointer | `MaxTilt`, `ChildContent` |

### [Buttons and forms](https://mudblazor-transition.onrender.com/interactions#controles)

| Component | Effect | Useful parameters |
| --- | --- | --- |
| `ShimmerText` | A pausable shimmer moves across the letters | `DurationMs`, `AutoPlay`, `Repeat`, `PlayLabel`, `PauseLabel` |
| `MotionSwitch` | The thumb bounces at the end of its travel | `@bind-Value`, `Label`, `Color`, `Disabled` |
| `MotionMagneticSlider` | Each stop attracts the thumb, which springs to the nearest one on release. `Darken` shades the track towards the last stop | `Stops`, `@bind-Value`, `Label`, `Darken`, `Disabled`, `InputId` |
| `MotionButton` · `Filled` | A wave of light crosses the button | `Size`, `Color`, `OnClick`, `ShowControls` |
| `MotionButton` · `Outlined` | A beam travels around the outline | `Size`, `Color`, `Disabled`, `OnClick` |
| `MotionButton` · `Text` | A highlight sweeps across the label | `Size`, `Color`, `OnClick`, `ChildContent` |
| [`MotionTagInput`](https://mudblazor-transition.onrender.com/interactions#tag-input) | Enter multiple tags with suggestions and removable chips. Press Enter or comma to add a keyword, Backspace to remove the last tag. | `@bind-Value`, `Suggestions`, `Label`, `Name`, `MaxTags`, `MaxLength`, `Effects` |
| `MotionCombobox<TItem>` | The list fades in under the field and its options enter one after another. Typing filters the list without replaying the entrance. | `@bind-Value`, `@bind-Text`, `Items`, `ToStringFunc`, `SearchFunc`, `DebounceMs`, `AllowFreeText`, `Loading`, `EmptyText`, `MaxItems` |
| `MotionFields` | Outlined fields gain a focus ring. Underlined inputs in `.catalog-inputs` keep their native bottom line. | `Options`, `InitialSelection`, labels |
| `MotionTabs` | The slider follows the active tab and the panel enters in the direction of navigation | `MudTabPanel`, `@bind-ActivePanelIndex`, `KeepPanelsAlive`, `Effects` |
| `MotionProgress` | Display live progress or advance the demo in steps | `Value`, `Indeterminate`, `Step`, `ProgressChanged` |
| Native controls in `motion-surfaces` | Checkbox and radio icons pop when their value changes, the slider thumb grows while pressed, and a field shakes once when validation fails | `MudCheckBox`, `MudRadio`, `MudRating`, `MudSlider`, `MudTextField` |
| `MotionPresence` | Content plays its exit before Blazor removes it, and reverses if it is shown again mid-exit | `@bind-Visible`, `Transition`, `EnterDurationMs`, `ExitDurationMs`, `OnExited` |
| `MotionList<TItem>` | A removed row fades out and its neighbours close up. A new row opens its place | `Items`, `ItemKey`, `ItemTemplate`, `Label`, `Transition`, `EnterDurationMs`, `ExitDurationMs`, `RowClass` |
| `MotionMorph` | A button grows into the panel it opens and folds back. Below 600 px, the panel is a sheet that a finger pulls down | `@bind-Open`, `Trigger`, `Label`, `TriggerLabel`, `AlignEnd`, `Shortcut` |
| `MotionPart` | Content found in both the button and the panel of a `MotionMorph` travels from one to the other | `Name` |
| `MotionAvatarGroup` | Hover, focus or tap a portrait to identify someone. The count reveals the remaining names. | `Items` (`IReadOnlyList<MotionAvatar>`), `Limit` (4), `Label`, `Class`, `Effects` |
| `MotionStack<TItem>` | Overlapping items, then how many are left | `Items`, `ItemTemplate`, `Max`, `ItemKey`, `PartName` |
| `MotionHighlight` | One highlight slides from row to row, with the pointer or the keyboard | `Rows` |
| `MotionDrill<TValue>` | A list slides away for the details of one row, then comes back. The height follows | `Value`, `Depth`, `Title`, `OnBack`, `BackLabel`, `DurationMs` |

### Application integration

```razor
<NotificationBell Compact="true" Label="Notifications" Count="@unread"
                  ArrivalVersion="@arrivals" OnClick="ToggleDrawer" />
<MotionTabs @bind-ActivePanelIndex="activeTab" KeepPanelsAlive="true">
    <MudTabPanel Text="Summary">@summary</MudTabPanel>
    <MudTabPanel Text="History">@history</MudTabPanel>
</MotionTabs>
```

With `OnClick`, your application controls `Count`. Increment `ArrivalVersion` only for incoming notifications. Omit it to ring on count increases. Without a click handler, the demo increments the count. `MotionTabs` supports any number of native panels. Two- and three-label examples still support `FirstTab`, `SecondTab`, `ThirdTab` and `@bind-ActiveIndex`.

`MotionMagneticSlider` keeps a native range input: the arrow keys, **Home** and **End** move from stop to stop, and screen readers announce the name of the stop. `Value` is the position in `Stops`. `ValueChanged` runs once, on release. Set `--mt-slider-color`, `--mt-slider-track` and `--mt-slider-size` to fit your theme.

```razor
<MotionMagneticSlider Label="Spiciness" Stops="@(["Mild", "Medium", "Hot"])" @bind-Value="spiciness" Darken="true" />
```

`MotionCombobox` builds on `MudAutocomplete`. Opening the field shows every option, and typing keeps the options that contain the text, ignoring case and accents. The matching part is highlighted. Use the arrow keys, **Home** and **End** to move, **Enter** to pick and **Tab** to leave without picking. The first **Escape** closes the list and the second clears the field. Without `AllowFreeText`, the first one also drops text that matches no option and restores the last choice. A polite live region announces the number of results, `LoadingText` while `Loading` is set, or `EmptyText`.

Replace `Items` to refresh an open list: focus stays in the field. When the parent sets `Value`, including `null`, the text follows. `ValueChanged` doesn't delay the text, so it can load the next list. With `AllowFreeText`, a name typed by hand is kept: string items receive it in `Value`, other types read it through `@bind-Text`. For a server source, set `SearchFunc`: the component waits `DebounceMs` after the last keystroke and cancels the previous search token. The list renders in `MudPopoverProvider`, so style it with `PopoverClass`.

```razor
<MotionCombobox TItem="string" Label="Azure DevOps project" Items="projects" Value="project" ValueChanged="SelectProject" />
<MotionCombobox TItem="string" Label="Repository" Items="repositories" Loading="loading" AllowFreeText="true"
                @bind-Value="repository" />

@code {
    private string[] projects = [];
    private string[] repositories = [];
    private string? project, repository;
    private bool loading;

    private async Task SelectProject(string? value)
    {
        (project, repository, repositories, loading) = (value, null, [], value is not null);
        if (value is null) return;
        try { repositories = await devOps.GetRepositoriesAsync(value); }
        catch (HttpRequestException) { } // AllowFreeText lets the user type the name.
        finally { loading = false; }
    }
}
```

Bind `Busy` on `MotionButton` or `MotionIconButton` to pending work. Set `MotionButton.Succeeded` to `true`, `false` or `null` for success, failure or no result. Use `Class` and `Style` to customize the controls.

`SpinnerToCheck` and `ThinkingStates` follow the same contract. Once you set `Busy`, `Succeeded` or `OnRun` (and `Step` for `ThinkingStates`), the component shows your operation's state instead of running its timed demo. `Succeeded="false"` shows `ErrorLabel`. Without `OnCancel`, the button stays disabled while busy.

```razor
<SpinnerToCheck Busy="@checking" Succeeded="@found" OnRun="CheckAddress" OnCancel="() => cts?.Cancel()" />

@code {
    private bool checking;
    private bool? found;
    private CancellationTokenSource? cts;

    private async Task CheckAddress()
    {
        cts = new CancellationTokenSource();
        (checking, found) = (true, null);
        try { found = await addresses.ExistsAsync(address, cts.Token); }
        catch (OperationCanceledException) { }
        finally { checking = false; }
    }
}
```

Blazor removes content as soon as a condition becomes false. Wrap it in `MotionPresence` to keep it in the DOM for `ExitDurationMs` while it leaves. During the exit the content is `inert`, so it can't receive focus. Content present on the first render appears without motion unless you set `AnimateOnFirstRender`. For content that replaces a `MudSkeleton`, add the `motion-enter` class: it fades in when Blazor inserts it.

```razor
<MotionPresence @bind-Visible="showNotice" Transition="MotionPresenceTransition.Collapse">
    <MudAlert Severity="Severity.Info" ShowCloseIcon="true" CloseIconClicked="() => showNotice = false">Delivery is paused.</MudAlert>
</MotionPresence>
```

`MotionMorph`, `MotionHighlight` and `MotionDrill` compose into a menu with levels. Escape goes back one level, then closes the panel. Going back gives the focus to the row that opened the level.

```razor
<MotionMorph Label="Settings" @bind-Open="open">
    <Trigger>Settings</Trigger>
    <ChildContent>
        <MotionDrill Value="section" Depth="@(section is null ? 0 : 1)" Title="@(name => name)" OnBack="() => section = null">
            @if (context is null)
            {
                <MotionHighlight>
                    <button type="button" @onclick="@(() => section = "Alerts")">Alerts</button>
                    <button type="button" @onclick="@(() => section = "Opening hours")">Opening hours</button>
                </MotionHighlight>
            }
            else
            {
                <SectionForm Name="context" />
            }
        </MotionDrill>
    </ChildContent>
</MotionMorph>
```

Put a `MotionStack` in the button and a `MotionPart` with the same name in each row, and every picture travels to its row.

```razor
<MotionMorph Label="Couriers" TriggerLabel="Show the couriers">
    <Trigger>
        <MotionStack Items="couriers" Max="3" PartName="@(courier => courier.Id)">
            <ItemTemplate><MudAvatar>@context.Initials</MudAvatar></ItemTemplate>
        </MotionStack>
    </Trigger>
    <ChildContent>
        @foreach (var courier in couriers)
        {
            <p><MotionPart Name="@courier.Id"><MudAvatar>@courier.Initials</MudAvatar></MotionPart> @courier.Name</p>
        }
    </ChildContent>
</MotionMorph>
```

### Motion tokens and scopes

Every component reads the same CSS custom properties. Override them on `:root` or on a container to change the pace of the whole library.

| Token | Default | Used for |
| --- | --- | --- |
| `--mt-duration-press` | `100ms` | Press feedback, slider thumb |
| `--mt-duration-hover` | `150ms` | Hover and color changes on native surfaces |
| `--mt-duration-enter` | `200ms` | Entrances, check pops, field rejection |
| `--mt-duration-exit` | `160ms` | Exits |
| `--mt-duration-layout` | `250ms` | Progress and size changes |
| `--mt-ease-out`, `--mt-ease-in`, `--mt-ease-in-out`, `--mt-ease-spring` | | Entrances, exits, state changes, settling |
| `--mt-shift` | `6px`, `0px` with reduced motion | Distance of entrance and exit movements |

`MotionScope Effects="false"` turns off the motion of every library component inside it and sets the tokens to `0s` for native surfaces. Scopes nest: an inner scope can't turn motion back on. Dialogs, menus and snackbars render outside your markup, in MudBlazor's providers, so place those providers inside the scope or use the `Effects` parameter.

```razor
<MotionScope Effects="@userWantsMotion">
    <MotionTabs>...</MotionTabs>
    <MudStack Class="motion-surfaces">...</MudStack>
</MotionScope>
```

Apply `motion-surfaces` to a MudBlazor container or to `body` to include dialogs, menus, lists and snackbars. Use `motion-dialog-icon` on the dialog body icon and `motion-dismiss` on dismissal buttons. Effects respect `prefers-reduced-motion`. Load the optional `_content/Synker.MudMotion/surfaces.js` script with `type="module"` to move the active navigation indicator and reposition table rows and snackbars that remain in the DOM.

### [Light and glass](https://mudblazor-transition.onrender.com/interactions#surfaces)

| Component | Effect | Useful parameters |
| --- | --- | --- |
| `BeamCard` | A beam traces the border continuously or twice per check | `DurationMs`, `StrokeWidth`, `Continuous`, `OnVerify` |
| `LiquidGlassMap` | The glass refracts as the pointer moves or a marker changes | `GlassThickness`, `Blur`, `OnSelect` |

### Keyboard and system preferences

- **Enter** or **Space** moves the tile. The arrow keys tilt the 3D card and **Escape** resets it.
- **Escape** closes the menu or map details and returns focus to the trigger.
- `prefers-reduced-motion` limits decorative movement. The map uses an opaque panel when the user requests reduced transparency. SVG refraction depends on browser support.
- Default labels follow `CultureInfo.CurrentUICulture`. French cultures use French and all others use English. Explicit component labels take precedence.
- Components use the active MudBlazor theme. The slate and amber background belongs to the demo site.

## For AI agents

Coding agents can find out whether a component fits a need without reading the source:

- [`llms.txt`](https://mudblazor-transition.onrender.com/llms.txt) lists each component with the need it answers, what starts its motion and its parameters.
- [`components.json`](https://mudblazor-transition.onrender.com/components.json) adds parameter types, defaults and descriptions. The NuGet package ships the same file at its root, next to `README.md`.
- The package includes the XML documentation, so editors and language servers show a summary for every component parameter.

Both files are generated from the components, their `[MotionCatalog]` attribute and their `///` comments, so they follow the code.

## Local development

The library and playground live in `src/`, documentation in `docs/`, browser checks in `tests/`, and asset generators in `tools/`.

From the repository root, use the .NET 10 SDK to start the [local storybook](http://127.0.0.1:5189/).

```shell
dotnet watch --project src/Synker.MudMotion.Playground/Synker.MudMotion.Playground.csproj --no-hot-reload run --urls http://127.0.0.1:5189
```

To try a release without building it, extract `Synker.MudMotion.Playground-*.zip` and run `dotnet Synker.MudMotion.Playground.dll --urls http://127.0.0.1:5189` from the extracted directory with the ASP.NET Core 10 runtime installed.

### Browser tests

Install Chrome and Node.js 24. Leave the site running and open a second PowerShell terminal.

```powershell
npm install --prefix .local/browser --no-save --ignore-scripts playwright@1.62.1
$env:NODE_PATH = (Resolve-Path .local/browser/node_modules).Path
$env:MOTION_LAB_URL = 'http://127.0.0.1:5189'
node tests/playbook.cjs
```

The tests cover all editable examples, editing and copying code, language and theme selection, keyboard controls, and reduced motion on mobile. They also fail when a public component has no `[MotionCatalog]` attribute, when a parameter has no `///` summary, or when the committed `src/Synker.MudMotion/components.json` is out of date. To refresh that file after changing a component, run the tests with `$env:CATALOG_WRITE = '1'` and commit it.

The Playground turns prerendering off. A second host covers static server rendering and enhanced navigation. It starts by itself:

```powershell
dotnet build tests/Ssr -c Release
node tests/ssr.cjs
```

### Releases and hosting

[GitHub Actions](https://github.com/Fazzani/Synker.MudMotion/actions/workflows/ci.yml) tests the published viewer in Chrome with Playwright, starts the Docker container, and checks that the Blazor script loads. After validation, a `vX.Y.Z` tag publishes the NuGet package file, viewer archive, and `SHA256SUMS` to GitHub Releases. The `nuget` job then verifies the checksums and pushes the same package to NuGet.org. Before tagging a release, configure NuGet.org Trusted Publishing with owner `Fazzani`, repository `Synker.MudMotion`, workflow file `ci.yml`, and environment `nuget`. Restrict the GitHub environment to `v*` tags. A `v-generative-X.Y.Z` or `v-generative-X.Y.Z-preview` tag runs the same tests, then publishes only `Synker.MudMotion.Generative` with that version. It depends on the latest stable `Synker.MudMotion` on NuGet.org, so release the animation library first when both change. [NuGet.org Trusted Publishing setup](https://learn.microsoft.com/nuget/nuget-org/trusted-publishing)

The viewer uses Blazor Server and WebSockets. On [Render](https://render.com/docs/web-services), create a **Web Service** from `master` with the root [Dockerfile](https://github.com/Fazzani/Synker.MudMotion/blob/master/Dockerfile), port `10000`, and health check path `/`. For automatic deployments, connect your Git provider and select **After CI Checks Pass**. The demo’s [build filters](https://render.com/docs/monorepo-support#build-filters) watch source code, web assets, and build files. Changes limited to documentation or tests skip deployment.

<details>
<summary>Load a local BackOffice theme</summary>

The theme stays in the demo host. Set the path to the Blazor BackOffice project directory.

```powershell
$backOffice = (Resolve-Path '../BackOffice').Path
dotnet run --project src/Synker.MudMotion.Playground/Synker.MudMotion.Playground.csproj -p:StoreLocatorBackOffice="$backOffice" --urls http://127.0.0.1:5189
```

</details>

<details>
<summary>Regenerate effect assets</summary>

The [Border Beam](https://libraries.dev/beam) and [Liquid Glass](https://github.com/DevSam7t3/liquid-glass) assets ship with their MIT licenses in `src/Synker.MudMotion/wwwroot`. React is only needed to extract the Border Beam stylesheet. Browsers load the resulting assets locally.

```powershell
$deps = Join-Path $env:TEMP 'motion-lab-deps'
npm install --prefix $deps --ignore-scripts --no-audit --no-fund border-beam@1.4.1 react@19.3.1 react-dom@19.3.1 @avenra/liquid-glass@1.2.0 esbuild@0.28.2
$env:NODE_PATH = Join-Path $deps 'node_modules'
node tools/generate-effects.cjs
```

</details>

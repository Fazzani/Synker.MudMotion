![](https://raw.githubusercontent.com/Fazzani/Synker.MudMotion/master/src/Synker.MudMotion/icon.png)

# MudMotion

[![NuGet](https://img.shields.io/nuget/v/Synker.MudMotion?logo=nuget&label=NuGet)](https://www.nuget.org/packages/Synker.MudMotion/)
[![CI](https://github.com/Fazzani/Synker.MudMotion/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Fazzani/Synker.MudMotion/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-218739)](https://github.com/Fazzani/Synker.MudMotion/blob/master/LICENSE)

Animated Razor components for **MudBlazor 9** on **.NET 10**. Slide a highlight between tabs or turn a spinner into a checkmark. Components follow your theme and respect reduced motion preferences.

**[Try the live examples](https://mudblazor-transition.onrender.com/interactions)** · [Documentation](https://github.com/Fazzani/Synker.MudMotion/blob/master/docs/README.md)

**[Generative UI preview](https://github.com/Fazzani/Synker.MudMotion/blob/master/docs/generative.md)** · Compose validated dashboards with streaming updates, named data series and host actions. Try the three scenarios at `/generative` in the local Playground.

## Quick start

In an [interactive MudBlazor app](https://mudblazor-transition.onrender.com/), install the package and add `@using Synker.MudMotion` to `_Imports.razor`.

```shell
dotnet add package Synker.MudMotion
```

In `App.razor`, load the stylesheet in `<head>` and the module before `</body>`, after the MudBlazor assets.

```html
<link rel="stylesheet" href="_content/Synker.MudMotion/transition.css" />
<script type="module" src="_content/Synker.MudMotion/transition.js"></script>
```

Add a switch to an interactive page to toggle the sliding tab indicator.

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

## Tag input with suggestions and removable chips

[Try MotionTagInput](https://mudblazor-transition.onrender.com/interactions#tag-input) to enter multiple keywords. Pick a suggestion, press Enter, type a comma or use **+**. Backspace in the empty field removes the last chip. Selected tags leave the suggestions until removed.

```razor
<MotionTagInput Label="Tags" @bind-Value="_tags" Name="tags"
                Suggestions='@(["Blazor", "Design", "Mobile", "Web"])'
                MaxTags="10" MaxLength="30" />

@code {
    private string[] _tags = ["Blazor"];
}
```

`ValueChanged` receives the updated string array. Tags are unique ignoring case. `MaxTags` and `MaxLength` default to 10 and 30. `MaxLength` applies to each tag, so a longer comma-separated list can be pasted. A tag that is too long stays in the field with a message. At the limit, a status message says so and the field keeps the focus, so Backspace still removes the last tag. Use `AddLabel`, `RemoveLabel` and `Hint` to customize the instructions, `Class` for styling and `Effects="false"` to disable transitions.

In static SSR, load the same CSS and JavaScript as above. `Name` submits a comma-separated form field. After the custom element is ready, set its `value` and `dataset.suggestions` to comma-separated strings. Call `commit()` before reading the form programmatically to include pending text.

## Notifications

Place one `MotionToaster` in your interactive layout. Keep the app's generated `YourApp.styles.css` link for the scoped styles. The `transition.js` module loads `toaster.js` for you.

```razor
<MotionToaster Source="_messages" />
<MudButton OnClick="Notify">Save</MudButton>

@code {
    private readonly MotionToasts _messages = new();
    private void Notify() => _messages.Show(new("Saved") { Severity = Severity.Success });
}
```

Share `Source` within one UI scope. `Show` returns an ID for `Update` and `Dismiss`. Use `DismissAll` to clear the queue. `TrackAsync(operation, loading, success, error)` updates one capsule and rethrows failures. Set `Loading` for manual progress and resolve it with `Update`.

Success, information and warning messages last 3, 4 and 6 seconds. An `Action` with `RunAsync` gets 8 seconds. Errors without an action and loading messages stay visible. Override `Duration`, set `Persistent`, or disable `AutoHide`. `Dismissible`, `PauseOnHover` and `PauseOnFocus` control interaction. Expanding the stack pauses every countdown. Set `Urgent` on critical errors for priority and an alert announcement. Give repeated events a `DeduplicationKey` to show a count.

Customize `CloseLabel`, `MoreLabel`, `Class` and `RunAction` on the host. A message can override `CloseLabel`, handle `OnCloseAsync` and set `DismissOnAction` to false. Use `Effects="false"` to disable movement. Adjust `--mt-toast-bottom` and `--mt-toast-z` for fixed toolbars and overlays.

## Panels and organization

Try the editable examples in [Interactions](https://mudblazor-transition.onrender.com/interactions#layouts).

- `MotionResizer` is a vertical separator for a panel at the inline start. Bind its `Value` and set the parent's `--panel-size` from the same width, or set `Variable` to use another custom property. `Min`, `Max` and `Default` define the range and reset width. `Collapsed`, `CollapsedSize` and `CollapsedChanged` enable folding. Drag or use the arrow keys to resize. Home and End reach the limits. Enter or double-click resets the width.
- `MotionBoard<TItem>` renders the given `Columns` with cards from `ItemsOf`. Supply stable `KeyOf` values, accessible `LabelOf` names, a `Card` template and `CanMove` rules. Update the lists in `OnMove`. Use `TotalOf` and `ColumnFooter` for partially loaded columns, or `--mt-board-column-width` to control column sizing. Cards move between columns by drag, long press or Alt + Left/Right.
- `MotionTree<TItem>` renders `Items` and `ChildrenOf` with your `Row` template and stable `KeyOf` values. Include a focusable link or button in each row for keyboard moves and supply `ToggleLabel` for each branch. The host updates expansion in `OnToggle` and reorders items in `OnMove`. The move contains the new `Parent` and the sibling to insert `Before`, with `null` meaning the root or the end of the branch respectively. Alt + Up/Down reorders and Alt + Left/Right changes level. Touch users can press and hold, then drag. `MovedText` provides the keyboard announcement.
- `MotionInlineComposer` opens a single-line input in place. Set `Label`, `Placeholder` and `SubmitLabel` to name the controls. `OnSubmit` receives the trimmed text on Enter or button press. Blank entries are ignored. Escape discards the draft. Submission and cancellation return focus to the trigger. Leaving a non-empty field keeps the draft.
- `ThinkingStates` with `Inline="true"` renders the current stage through `MotionStatusText` without the start/stop button. Drive `Step` from the host (0–2 for the stages, 3 for success) or set `Succeeded` for the outcome. The [agent activity example](https://mudblazor-transition.onrender.com/interactions#layout-agents) uses `Announce="false"` so that simulated updates do not repeatedly interrupt screen readers.
- `MotionStatusText` shows `Text` on one line and animates each replacement without resizing its row. The full value stays available to assistive technology. Set `Announce="false"` for frequent updates. Both components accept `Class` and `Effects`.
- `MotionSwap` reveals new `ChildContent` when `ContentKey` changes. Keep the trigger outside the swap to retain focus, and keep the key stable while users edit the current content.

## Portraits

```razor
<MotionAvatarGroup Items="team" Label="Delivery team" Limit="2" />

@code {
    private readonly MotionAvatar[] team =
    [
        new("ines", "Inès Morel", "/portraits/ines.webp"),
        new("noa", "Noa Petit"),
        new("mila", "Mila Chen")
    ];
}
```

Hover, focus or tap a portrait to read a name. The counter shows the remaining names. Each `MotionAvatar` takes a stable, unique nonempty key, a name and an optional image URL. Initials replace missing images. `Limit` defaults to four. Use `Label` to name the group, `Class` to style it and `Effects="false"` to disable motion.

Keep a list steady while rows come and go, and confirm a copy in place:

```razor
<MotionList Items="_guests" ItemKey="@(guest => guest.Id)" Label="Guests">
    <ItemTemplate>
        <div class="guest">@context.Name <MotionCopyButton Text="@context.Email" Label="Copy the address" /></div>
    </ItemTemplate>
</MotionList>
```

`MotionList` keeps a removed row in the DOM while it leaves, then drops it. Give each item a stable, unique `ItemKey` and put the space between rows inside `ItemTemplate`. `MotionCopyButton` copies `Text`, or calls `OnCopy` when the text must be loaded first: return `false` to show the error icon.

Run any action from a button that shows its own progress and result:

```razor
<MorphButton Label="Save" DoneLabel="Saved" ErrorLabel="Not saved" Icon="@Icons.Material.Outlined.Save"
             Busy="_saving" Succeeded="_saved" OnClick="SaveAsync" />
<MorphButton IconOnly="true" Variant="Variant.Text" Label="Send" DoneLabel="Sent" Icon="@Icons.Material.Outlined.Send"
             Busy="_sending" Succeeded="_sent" OnClick="SendAsync" />
```

`MorphButton` shrinks into a progress ring while `Busy` is true, then opens on the result given by `Succeeded` and returns to rest after `ResetAfterMs`. `IconOnly` keeps a square icon button of a constant size. Set `--morph-button-size` and `--morph-button-radius` to match your buttons.

[Component catalog](https://github.com/Fazzani/Synker.MudMotion/blob/master/docs/README.md#component-catalog) · [Local development](https://github.com/Fazzani/Synker.MudMotion/blob/master/docs/README.md#local-development) · [llms.txt](https://mudblazor-transition.onrender.com/llms.txt) · [components.json](https://mudblazor-transition.onrender.com/components.json)

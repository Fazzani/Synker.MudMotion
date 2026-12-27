using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using static Synker.MudMotion.MotionLanguage;

namespace Synker.MudMotion;

/// <summary>Turns an add row into a single-line editor and returns focus after submission or cancellation.</summary>
public partial class MotionInlineComposer
{
    /// <summary>Text of the button that opens the editor.</summary>
    [Parameter] public string Label { get; set; } = T("Add item", "Ajouter un élément");

    /// <summary>Prompt and accessible name of the text field.</summary>
    [Parameter] public string Placeholder { get; set; } = T("Enter an item", "Saisir un élément");

    /// <summary>Accessible name and tooltip for the submit button.</summary>
    [Parameter] public string SubmitLabel { get; set; } = T("Add", "Ajouter");

    /// <summary>Receives the trimmed, non-empty text when submitted.</summary>
    [Parameter, EditorRequired] public EventCallback<string> OnSubmit { get; set; }

    /// <summary>Additional CSS classes for the composer.</summary>
    [Parameter] public string? Class { get; set; }

    private ElementReference _trigger;
    private ElementReference _input;
    private string _draft = string.Empty;
    private bool _open;
    private bool _focusPending;
    private bool _submitting;

    private void Open()
    {
        _open = true;
        _focusPending = true;
    }

    private void Close(bool restoreFocus)
    {
        _draft = string.Empty;
        _open = false;
        _focusPending = restoreFocus;
    }

    private void CloseIfEmpty()
    {
        // A blur from the removed input can arrive before the closing render is acknowledged.
        if (_open && string.IsNullOrWhiteSpace(_draft))
            Close(false);
    }

    private void HandleKeyDown(KeyboardEventArgs args)
    {
        if (args.Key == "Escape" && !_submitting)
            Close(true);
    }

    private async Task SubmitAsync()
    {
        if (_submitting || string.IsNullOrWhiteSpace(_draft))
            return;

        _submitting = true;
        try
        {
            await OnSubmit.InvokeAsync(_draft.Trim());
            Close(true);
        }
        finally
        {
            _submitting = false;
        }
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (_focusPending)
        {
            _focusPending = false;
            await (_open ? _input : _trigger).FocusAsync(preventScroll: true);
        }
    }
}

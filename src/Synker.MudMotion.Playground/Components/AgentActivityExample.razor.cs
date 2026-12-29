using Microsoft.AspNetCore.Components;
using static Synker.MudMotion.MotionLanguage;

namespace Synker.MudMotion.Playground;

public partial class AgentActivityExample
{
    [Parameter] public bool Effects { get; set; } = true;
    [CascadingParameter] private MotionScope? Scope { get; set; }

    private sealed record WorkItem(int Id, string Title, int Minutes, int[] Agents, string[] Messages);

    private static readonly Color[] Colors = [Color.Info, Color.Secondary, Color.Success, Color.Error];
    private readonly List<WorkItem> _tasks =
    [
        new(194, T("Fix checkout on Safari", "Corriger le paiement sur Safari"), 4, [0],
            [T("Reproduced it in Safari 18", "Bug reproduit sur Safari 18"),
             T("Reading payment-form.tsx", "Lecture de payment-form.tsx"),
             T("Editing payment-form.tsx", "Modification de payment-form.tsx")]),
        new(193, T("Redesign the pricing page", "Revoir la page des tarifs"), 18, [1, 2, 3, 4],
            [T("Checking it at 375 px", "Vérification à 375 px"),
             T("Rewriting the plan names", "Révision des noms des offres"),
             T("Building a preview", "Préparation de l’aperçu")])
    ];
    private readonly PeriodicTimer _timer = new(TimeSpan.FromSeconds(2.5));
    private bool _expanded = true;
    private bool _paused;
    private bool _unread = true;
    private WorkItem? _chat;
    private int _step;

    // Stagger the simulated updates so adjacent cards never change at the same time.
    private int Step(WorkItem item) => _paused ? -1 : ((_step + item.Id % 2) / 2) % 3;

    private void AddTask(string title)
    {
        var id = _tasks.Max(item => item.Id) + 1;
        _tasks.Add(new(id, title, 0, [id],
            [T("Task received", "Tâche reçue"), T("Preparing a plan", "Préparation du plan"),
             T("Checking the result", "Vérification du résultat")]));
    }

    private void ToggleChat(WorkItem item)
    {
        _chat = _chat == item ? null : item;
        if (item.Id == 194) _unread = false;
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (!firstRender) return;
        while (await _timer.WaitForNextTickAsync())
        {
            if (_paused || !_expanded) continue;
            _step++;
            StateHasChanged();
        }
    }

    public void Dispose() => _timer.Dispose();
}

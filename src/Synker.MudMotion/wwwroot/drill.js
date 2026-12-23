const drills = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const focusable = 'a[href],button,input,select,textarea,summary,[tabindex]';
const stops = level => [...level.querySelectorAll(focusable)].filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length);
const active = root => [...root.children].find(level => !level.dataset.exit);

export function attach(id, back) {
    const root = document.getElementById(id);
    if (!root || drills.has(id)) return;
    const events = new AbortController();
    // Position of the control that opened each level, to give it the focus back.
    const opened = new Map();
    let current = active(root), held = null, height = current?.offsetHeight ?? 0, resizing = null;
    // The panel around may have given the focus to a row before this script arrived.
    if (current?.contains(document.activeElement)) held = stops(current).indexOf(document.activeElement);

    root.addEventListener('focusin', event => {
        if (current?.contains(event.target)) held = stops(current).indexOf(event.target);
    }, { signal: events.signal });
    root.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented || !(Number(current?.dataset.depth) > 0)) return;
        // The panel around stays open: Escape first goes back one level.
        event.preventDefault();
        back.invokeMethodAsync('BackAsync');
    }, { signal: events.signal });

    // Runs before the browser paints the new level, wherever the component is rendered.
    const watcher = new MutationObserver(() => {
        const next = active(root);
        if (!next || next === current) return;
        const deeper = Number(next.dataset.depth) > Number(current?.dataset.depth);
        const inside = held !== null && (document.activeElement === document.body || root.contains(document.activeElement));
        if (deeper) opened.set(current.dataset.depth, held);
        current = next;
        held = null;
        const style = getComputedStyle(root), to = next.offsetHeight;
        const duration = parseFloat(style.getPropertyValue('--drill-duration')) || 0;
        // Halfway through another change, start from the height on screen.
        const from = resizing?.playState === 'running' ? root.offsetHeight : height;
        resizing?.cancel();
        height = to;
        if (duration && !reduced.matches && from !== to)
            resizing = root.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration, easing: style.getPropertyValue('--mt-ease-out').trim() || 'ease-out' });
        if (!inside) return;
        const target = deeper ? next.querySelector('.motion-drill-title') ?? stops(next)[0] : stops(next)[opened.get(next.dataset.depth)] ?? stops(next)[0];
        target?.focus({ preventScroll: true });
    });
    watcher.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-exit'] });
    // The height before a change of level, since the old one leaves the flow in the same render.
    const size = new ResizeObserver(() => { if (resizing?.playState !== 'running') height = active(root)?.offsetHeight ?? height; });
    size.observe(root);
    events.signal.addEventListener('abort', () => { watcher.disconnect(); size.disconnect(); });
    drills.set(id, events);
}

export function dispose(id) {
    drills.get(id)?.abort();
    drills.delete(id);
}

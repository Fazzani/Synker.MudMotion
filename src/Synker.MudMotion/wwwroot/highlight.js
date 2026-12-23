const lists = new Map();

export function attach(id, rows, effects) {
    dispose(id);
    const root = document.getElementById(id);
    const mark = root?.firstElementChild;
    if (!mark) return;
    const events = new AbortController();
    const { signal } = events;
    let row = null;
    const size = new ResizeObserver(() => row && place());

    function place() {
        if (!row.isConnected) return leave();
        const a = root.getBoundingClientRect(), b = row.getBoundingClientRect();
        mark.style.translate = `${b.left - a.left - root.clientLeft + root.scrollLeft}px ${b.top - a.top - root.clientTop + root.scrollTop}px`;
        mark.style.width = `${b.width}px`;
        mark.style.height = `${b.height}px`;
    }

    function reach(next) {
        if (next === row) return;
        if (row) size.unobserve(row);
        // The first row lights up in place. The mark only slides between two rows.
        mark.toggleAttribute('data-sliding', effects && row !== null);
        row = next;
        place();
        mark.toggleAttribute('data-shown', row !== null);
        if (row) size.observe(row);
    }

    function leave() {
        if (row) size.unobserve(row);
        row = null;
        mark.removeAttribute('data-shown');
    }

    const find = node => {
        const found = node.closest?.(rows);
        return found && root.contains(found) && !found.matches(':disabled, [aria-disabled=true]') ? found : null;
    };
    const focused = () => {
        const node = root.contains(document.activeElement) && document.activeElement.matches(':focus-visible') ? find(document.activeElement) : null;
        if (node) reach(node); else leave();
    };
    root.addEventListener('pointerover', event => {
        const node = event.pointerType === 'touch' ? null : find(event.target);
        if (node) reach(node);
    }, { signal });
    root.addEventListener('pointerleave', focused, { signal });
    root.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) focused(); }, { signal });
    root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget) && !root.matches(':hover')) leave(); }, { signal });
    signal.addEventListener('abort', () => size.disconnect());
    lists.set(id, events);
}

export function dispose(id) {
    lists.get(id)?.abort();
    lists.delete(id);
}

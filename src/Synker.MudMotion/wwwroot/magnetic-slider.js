const sliders = new Map();

export function place(id, value, stops, effects) {
    const root = document.getElementById(id);
    if (!root) return;
    if (!sliders.has(id)) sliders.set(id, create(root));
    sliders.get(id).place(value, stops, effects);
}

export function dispose(id) {
    sliders.get(id)?.events.abort();
    sliders.delete(id);
}

function create(root) {
    const input = root.querySelector('input');
    const text = root.querySelector('.motion-magnetic-slider-value');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = { signal: events.signal, capture: true };
    let names = [], effects = true, held = false;

    // A stop pulls the thumb: it lingers there, then crosses quickly to the next one.
    function attracted(at) {
        const stop = Math.round(at), gap = at - stop;
        return stop + Math.sign(gap) * .5 * (2 * Math.abs(gap)) ** 1.8;
    }

    function show(at) {
        const last = Number(input.max) || 1;
        root.style.setProperty('--mt-slider-at', String(at / last));
        const name = names[Math.round(at)] ?? '';
        if (text.textContent === name) return;
        // Keep the text node that Blazor updates.
        if (text.firstChild) text.firstChild.nodeValue = name; else text.textContent = name;
        input.setAttribute('aria-valuetext', name);
        if (effects && !reduced.matches) text.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: 'none' }], { duration: 160, easing: 'ease-out' });
    }

    function release() {
        held = false;
        root.removeAttribute('data-dragging');
        if (input.step !== '1') {
            input.value = String(Math.round(input.valueAsNumber));
            input.step = '1';
        }
        show(input.valueAsNumber);
    }

    root.addEventListener('pointerdown', event => {
        if (event.target !== input || event.button !== 0) return;
        held = true;
        if (effects && !reduced.matches) input.step = 'any';
    }, options);
    root.addEventListener('pointermove', event => {
        if (held && event.buttons) root.setAttribute('data-dragging', '');
    }, options);
    root.addEventListener('input', () => show(held ? attracted(input.valueAsNumber) : input.valueAsNumber), options);
    root.addEventListener('keydown', () => { if (held) release(); }, options);
    // Blazor reads the value from a capturing listener on the document. Round it before, on the window.
    window.addEventListener('change', event => { if (event.target === input) release(); }, options);
    // No change event follows when the thumb is back where it was.
    for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, () => { if (held) release(); }, options);

    return {
        events,
        place(value, stops, motion) {
            [names, effects] = [stops, motion];
            if (held) return;
            input.value = String(value);
            show(value);
        },
    };
}

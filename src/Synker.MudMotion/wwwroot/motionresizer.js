// Blazor may have removed the element by the time it calls dispose.
const handles = new Map();

// Only undo our own preview. The parent can render a new inline style at any time.
function preview(handle) {
    const { variable } = handle.dataset;
    const { style } = handle.parentElement;
    const original = style.getPropertyValue(variable);
    const priority = style.getPropertyPriority(variable);
    let last = original;
    return value => {
        if (style.getPropertyValue(variable) !== last) return false;
        last = value == null ? original : `${value}px`;
        style.setProperty(variable, last, priority);
        return true;
    };
}

export function attach(id, handle, owner) {
    if (!handle?.isConnected) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const rtl = () => getComputedStyle(handle).direction === 'rtl';
    let drag;
    let stopAnimation;

    document.addEventListener('keydown', event => {
        // On AZERTY, typing a literal backslash requires AltGr. Leave that chord for text input.
        const shortcut = handle.dataset.shortcut;
        const backslash = shortcut === '\\' && (event.key === '<' || event.code === 'Backslash' || event.code === 'IntlBackslash');
        if ((!backslash && event.key !== shortcut) || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey ||
            event.isComposing || event.defaultPrevented || !handle.getClientRects().length || handle.closest('[inert]')) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat && !drag) owner.invokeMethodAsync('ToggleAsync');
    }, { ...options, capture: true });

    function finish(commit) {
        if (!drag) return;
        const { id, start, value, show, toggle } = drag;
        drag = null;
        if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
        delete handle.dataset.dragging;
        // Otherwise the next key pressed would draw the keyboard focus mark.
        handle.blur();
        handle.setAttribute('aria-valuenow', Math.round(Number(handle.dataset.value)));
        if (!show(null) || !commit) return;
        if (toggle) owner.invokeMethodAsync('ToggleAsync');
        else if (value !== start) owner.invokeMethodAsync('CommitAsync', value);
    }

    handle.addEventListener('pointerdown', event => {
        if (drag || !event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        stopAnimation?.();
        handle.focus({ preventScroll: true });
        handle.setPointerCapture(event.pointerId);
        const start = Number(handle.dataset.value);
        drag = { id: event.pointerId, x: event.clientX, sign: rtl() ? -1 : 1, start, value: start, show: preview(handle) };
        handle.dataset.dragging = '';
    }, options);

    function move(event) {
        if (event.pointerId !== drag?.id) return;
        const { min, max, collapsed, threshold } = handle.dataset;
        const value = drag.start + drag.sign * (event.clientX - drag.x);
        if (collapsed === 'true') {
            drag.toggle = value > drag.start + 4;
            return;
        }
        drag.toggle = threshold != null && value < min - threshold;
        drag.value = Math.max(min, Math.min(max, value));
        if (!drag.show(drag.value)) return finish(false);
        handle.setAttribute('aria-valuenow', Math.round(drag.value));
    }

    handle.addEventListener('pointermove', move, options);
    handle.addEventListener('pointerup', event => {
        if (event.pointerId !== drag?.id) return;
        move(event);
        finish(true);
    }, options);
    for (const type of ['pointercancel', 'lostpointercapture']) {
        handle.addEventListener(type, event => {
            if (event.pointerId === drag?.id) finish(false);
        }, options);
    }
    handle.addEventListener('blur', () => finish(false), options);
    handle.addEventListener('keydown', event => {
        if (event.key === 'Escape' && drag) {
            event.preventDefault();
            event.stopPropagation();
            finish(false);
            return;
        }
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(event.key)) return;
        event.preventDefault();
        stopAnimation?.();
        if (drag || event.key.startsWith('Arrow')) {
            // Blazor handles arrows until the script can read the actual writing direction.
            event.stopPropagation();
            if (!drag) owner.invokeMethodAsync('StepAsync', (event.key === 'ArrowRight') !== rtl(), event.shiftKey);
        }
    }, options);

    handles.set(id, {
        align() {
            stopAnimation?.();
            if (handle.dataset.effects === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const panel = handle.parentElement;
            const items = new Map();
            for (const item of panel.querySelectorAll('[data-resize-item]')) {
                if (!items.has(item.dataset.resizeItem)) items.set(item.dataset.resizeItem, item.querySelector('svg'));
            }
            const pairs = [];
            for (const target of panel.querySelectorAll('[data-resize-target]')) {
                const from = items.get(target.dataset.resizeTarget);
                const to = target.querySelector('svg');
                if (from && to) pairs.push([from, to]);
            }
            // Measure both resting positions in one layout pass, even when reversing mid-flight.
            for (const icon of pairs.flat()) icon.style.translate = 'none';
            const offsets = pairs.map(([from, to]) => {
                const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
                return [(b.left + b.right - a.left - a.right) / 2, (b.top + b.bottom - a.top - a.bottom) / 2];
            });
            pairs.forEach((pair, index) => {
                for (const icon of pair) {
                    icon.style.removeProperty('translate');
                    icon.style.setProperty('--resize-x', `${offsets[index][0]}px`);
                    icon.style.setProperty('--resize-y', `${offsets[index][1]}px`);
                }
            });
        },
        animate(from) {
            stopAnimation?.();
            const reduced = matchMedia('(prefers-reduced-motion: reduce)');
            const duration = getComputedStyle(handle).getPropertyValue('--mt-duration-layout').trim();
            const ms = parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000);
            if (drag || handle.dataset.effects !== 'on' || reduced.matches || !(ms > 0)) return;
            const to = Number(handle.dataset.value);
            const show = preview(handle);
            const start = performance.now();
            let frame;
            handle.dataset.resetting = '';
            stopAnimation = () => {
                delete handle.dataset.resetting;
                cancelAnimationFrame(frame);
                show(null);
                stopAnimation = null;
            };
            function tick(now) {
                const remaining = 1 - (now - start) / ms;
                if (remaining <= 0 || handle.dataset.effects !== 'on' || reduced.matches || !show(to + (from - to) * remaining ** 3)) {
                    stopAnimation();
                    return;
                }
                frame = requestAnimationFrame(tick);
            }
            tick(start);
        },
        dispose() {
            controller.abort();
            stopAnimation?.();
            finish(false);
        }
    });
}

export function align(id) {
    handles.get(id)?.align();
}

export function animate(id, from) {
    handles.get(id)?.animate(from);
}

export function dispose(id) {
    handles.get(id)?.dispose();
    handles.delete(id);
}

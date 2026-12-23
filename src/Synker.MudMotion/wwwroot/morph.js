const panels = new Map();
const shortcuts = new Map();
const sheet = matchMedia('(width < 600px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const focusable = 'a[href],button,input,textarea,select,summary,[contenteditable],[tabindex]';
const clamp = (value, max) => Math.max(12, Math.min(value, max - 12));

// Tab stops only once in a group of radio buttons, on the checked one.
function skipped(node, panel) {
    return node.type === 'radio' && !node.checked &&
        [...panel.querySelectorAll('input[type=radio]:checked')].some(checked => checked.name === node.name);
}

function controls(panel) {
    return [...panel.querySelectorAll(focusable)].filter(node => node.tabIndex >= 0 && !skipped(node, panel) &&
        !node.matches(':disabled') && !node.closest('[inert]') && node.getClientRects().length &&
        getComputedStyle(node).visibility === 'visible');
}

function position(panel, button, end) {
    if (sheet.matches) {
        panel.setAttribute('aria-modal', 'true');
        return;
    }
    panel.removeAttribute('aria-modal');
    const r = button.getBoundingClientRect();
    const w = panel.offsetWidth, h = panel.offsetHeight;
    const below = innerHeight - r.bottom;
    const y = below >= h + 18 || below >= r.top ? r.bottom + 6 : r.top - h - 6;
    const x = end !== (getComputedStyle(button).direction === 'rtl') ? r.right - w : r.left;
    panel.style.setProperty('--morph-x', `${clamp(x, document.documentElement.clientWidth - w)}px`);
    panel.style.setProperty('--morph-y', `${clamp(y, innerHeight - h)}px`);
}

function listen(panel, button, state, dismissal) {
    const signal = state.events.signal;
    const place = () => position(panel, button, state.end);
    const resize = new ResizeObserver(place);
    resize.observe(panel);
    resize.observe(button);
    signal.addEventListener('abort', () => resize.disconnect());
    window.addEventListener('resize', place, { signal });
    document.addEventListener('scroll', place, { capture: true, signal });
    reduced.addEventListener('change', () => state.animation?.finish(), { signal });
    const close = state.close = () => dismissal.invokeMethodAsync('CloseAsync');
    panel.addEventListener('focusout', event => {
        if (event.relatedTarget) return;
        // A render can remove or disable the focused action without closing the panel.
        requestAnimationFrame(() => {
            if (!state.open || signal.aborted || document.activeElement !== document.body) return;
            if (!event.target.isConnected || event.target.matches(':disabled') || !event.target.getClientRects().length)
                (controls(panel)[0] ?? panel).focus();
        });
    }, { signal });
    document.addEventListener('pointerdown', event => {
        if (!state.open || button.contains(event.target)) return;
        if (panel.contains(event.target)) return;
        const target = event.target.closest(focusable);
        state.keepFocus = !sheet.matches && target && !target.matches(':disabled');
        if (!state.keepFocus) event.preventDefault();
        close();
    }, { capture: true, signal });
    document.addEventListener('keydown', event => {
        if (!state.open || event.defaultPrevented) return;
        // A panel opened from this one closes first.
        if ([...panels].some(([id, other]) => other !== state && other.open && panel.contains(document.getElementById(id)))) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            close();
        }
        if (event.key !== 'Tab' || !sheet.matches) return;
        const items = controls(panel);
        const index = items.indexOf(document.activeElement);
        if (index < 0 || index === (event.shiftKey ? 0 : items.length - 1)) {
            event.preventDefault();
            (items.at(event.shiftKey ? -1 : 0) ?? panel).focus();
        }
    }, { signal });
}

// On a phone, the panel follows a finger that pulls it down from its top edge. Far or fast enough, it closes.
function swipe(panel, state) {
    const signal = state.events.signal;
    let start = null, distance = 0;
    panel.addEventListener('touchstart', event => {
        start = null;
        const touch = event.touches[0];
        if (!sheet.matches || !state.open || event.touches.length > 1 || panel.scrollTop > 0 ||
            event.target.closest('.motion-morph-panel') !== panel || event.target.closest('input,textarea,select,[contenteditable]') ||
            touch.clientY - panel.getBoundingClientRect().top > 72 || getComputedStyle(panel, '::before').display === 'none') return;
        start = { x: touch.clientX, y: touch.clientY, time: event.timeStamp, moving: false };
        distance = 0;
    }, { passive: true, signal });
    panel.addEventListener('touchmove', event => {
        if (!start) return;
        const touch = event.touches[0];
        const x = touch.clientX - start.x, y = touch.clientY - start.y;
        if (!start.moving) {
            if (Math.hypot(x, y) < 8) return;
            // A sideways move or a long press belongs to the content.
            if (y <= Math.abs(x) || event.timeStamp - start.time > 300) { start = null; return; }
            start.moving = true;
            state.animation?.finish();
        }
        event.preventDefault();
        distance = Math.max(0, y);
        panel.style.transform = `translateY(${distance}px)`;
    }, { passive: false, signal });
    const end = async event => {
        const from = start;
        start = null;
        if (!from?.moving) return;
        const speed = distance / Math.max(1, event.timeStamp - from.time);
        if (event.type === 'touchend' && (distance > panel.offsetHeight / 3 || (distance > 40 && speed > .5))) {
            state.swiped = true;
            state.close();
            // The host may keep the panel open.
            await new Promise(resolve => setTimeout(resolve, 400));
            if (!state.swiped || signal.aborted) return;
            state.swiped = false;
        }
        const back = panel.style.transform;
        panel.style.transform = '';
        if (state.effects) panel.animate([{ transform: back }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' });
    };
    panel.addEventListener('touchend', end, { signal });
    panel.addEventListener('touchcancel', end, { signal });
}

// A part named the same way in the button and in the panel: where it stands in the button, seen from the panel.
function parts(panel, button, shift) {
    const named = root => new Map([...root.querySelectorAll('[data-motion-part]')].map(node => [node.dataset.motionPart, node]));
    const from = named(button);
    return [...named(panel)].filter(([name, node]) => from.get(name)?.getClientRects().length && node.getClientRects().length).map(([name, node]) => {
        const style = getComputedStyle(node);
        const current = { translate: style.translate, scale: style.scale };
        for (const running of node.getAnimations()) running.cancel();
        const a = from.get(name).getBoundingClientRect(), b = node.getBoundingClientRect();
        return { node, current, folded: {
            translate: `${a.left + a.width / 2 - b.left - b.width / 2 - shift.x}px ${a.top + a.height / 2 - b.top - b.height / 2 - shift.y}px`,
            scale: `${a.width / Math.max(1, b.width)}`
        } };
    });
}

export function shortcut(id, button, letter) {
    const events = new AbortController();
    shortcuts.set(id, { events });
    document.addEventListener('keydown', event => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== letter.toLowerCase()) return;
        // The browser has its own use for most of these keys.
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        if (!panels.get(id)?.open) {
            shortcuts.get(id).from = document.activeElement;
            for (const other of panels.values()) {
                if (!other.open) continue;
                other.keepFocus = true;
                other.close();
            }
        }
        button.click();
    }, { capture: true, signal: events.signal });
}

export function release(id) {
    shortcuts.get(id)?.events.abort();
    shortcuts.delete(id);
}

export async function show(id, dismissal, open, end, effects) {
    const panel = document.getElementById(id);
    if (!panel) return;
    const layer = panel.parentElement;
    const button = layer.previousElementSibling;
    let state = panels.get(id);
    if (!state) {
        if (!open) return;
        if (layer.showPopover) {
            layer.popover = 'manual';
            layer.showPopover();
        }
        state = { events: new AbortController() };
        panels.set(id, state);
        listen(panel, button, state, dismissal);
        swipe(panel, state);
    }
    state.end = end;
    position(panel, button, end);
    const animate = effects && !reduced.matches && panel.animate;
    state.effects = animate;
    if (state.open === open) {
        if (!animate) state.animation?.finish();
        return;
    }
    state.open = open;
    if (open) {
        const asked = shortcuts.get(id);
        state.from = asked?.from;
        if (asked) asked.from = null;
        (controls(panel)[0] ?? panel).focus({ preventScroll: true });
    } else if (!state.keepFocus) {
        const back = state.from?.isConnected && state.from !== document.body && !state.from.closest('[inert]') ? state.from : button;
        back.focus({ preventScroll: true });
    }
    state.keepFocus = false;

    const style = getComputedStyle(panel);
    const swiped = !open && state.swiped;
    state.swiped = false;
    const current = (state.animation || swiped) && { clipPath: style.clipPath, transform: style.transform, opacity: style.opacity };
    state.animation?.cancel();
    panel.style.transform = '';
    if (animate) {
        const a = panel.getBoundingClientRect(), b = button.getBoundingClientRect();
        const x = (a.width - b.width) / 2, y = (a.height - b.height) / 2;
        const shift = { x: b.left - a.left - x, y: b.top - a.top - y };
        // A panel pulled down leaves by the bottom, where the finger sends it.
        const closed = swiped ? { clipPath: 'inset(0px)', transform: `translate(0, ${a.height}px)`, opacity: 1 } : {
            clipPath: `inset(${y}px ${x}px round ${getComputedStyle(button).borderTopLeftRadius})`,
            transform: `translate(${shift.x}px, ${shift.y}px)`, opacity: 0
        };
        const expanded = { clipPath: `inset(0px round ${style.borderTopLeftRadius})`, transform: 'translate(0, 0)', opacity: 1 };
        const timing = {
            duration: open ? 320 : 220,
            easing: style.getPropertyValue('--mt-ease-out').trim() || 'cubic-bezier(.2,.75,.25,1)',
            fill: 'both'
        };
        const travelling = swiped ? [] : parts(panel, button, shift);
        const animation = state.animation = panel.animate([current || (open ? closed : expanded), open ? expanded : closed], timing);
        const placed = { translate: '0px 0px', scale: '1' };
        const moves = travelling.map(part => part.node.animate(
            [current ? part.current : open ? part.folded : placed, open ? placed : part.folded], timing));
        // Stays out of sight until the host removes it.
        if (swiped) panel.style.transform = closed.transform;
        try { await animation.finished; } catch { return; }
        if (animation !== state.animation) return;
        if (open) for (const move of [animation, ...moves]) move.cancel();
        state.animation = null;
    }
    if (!open) dispose(id);
}

export function dispose(id) {
    const state = panels.get(id);
    state?.events.abort();
    state?.animation?.cancel();
    panels.delete(id);
}

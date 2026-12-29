const trees = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const key = node => node ? Number(node.dataset.node) : null;
const parent = node => node.parentElement.parentElement.matches('.motion-tree') ? null : node.parentElement.closest('li[data-node]');
const row = node => node.firstElementChild;
const controls = node => [...row(node).querySelectorAll('a,button')];
const translate = (x, y) => `translate(${x}px, ${y}px)`;

function scrollParent(root) {
    for (let el = root.parentElement; el; el = el.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) return el;
    }
    return document.scrollingElement;
}

function position(el) {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + parseFloat(getComputedStyle(el).paddingLeft), y: rect.top };
}

export function attach(id, events) {
    const root = document.getElementById(id);
    if (!root || trees.has(id)) return;
    const line = root.querySelector('.motion-tree-line');
    const status = root.querySelector('.motion-tree-status');
    const listeners = new AbortController();
    const { signal } = listeners;
    const animations = new Set();
    const find = value => root.querySelector(`[data-node="${value}"]`);
    const nodes = () => [...root.querySelectorAll('[data-node]')].filter(n => !n.closest('[inert]'));
    let drag, pending, suppressClick;

    function stopMotion() {
        for (const animation of animations) animation.cancel();
        animations.clear();
    }

    function glide(el, from) {
        if (!from || reduced.matches || root.dataset.effects === 'off' || !el.animate) return;
        const to = position(el);
        if (from.x === to.x && from.y === to.y) return;
        const style = getComputedStyle(root);
        const time = style.getPropertyValue('--mt-duration-tree').trim() || '200ms';
        const animation = el.animate([
            { transform: translate(from.x - to.x, from.y - to.y) }, { transform: 'none' }
        ], {
            duration: parseFloat(time) * (time.endsWith('ms') ? 1 : 1000),
            easing: style.getPropertyValue('--mt-ease-out').trim() || 'ease-out'
        });
        animations.add(animation);
        animation.onfinish = animation.oncancel = () => animations.delete(animation);
    }

    function settle(move, done) {
        if (move !== pending || signal.aborted) return;
        const node = find(move.id);
        const accepted = node && key(parent(node)) === move.parent && key(node.nextElementSibling) === move.before;
        if (!accepted && !done) return;
        pending = null;
        move.copy?.remove();
        move.source.classList.remove('dragging');
        if (!node) return;
        if (move.focus >= 0) controls(node)[move.focus]?.focus();
        if (accepted) {
            for (const item of nodes()) glide(row(item), move.positions.get(key(item)));
        } else if (move.copy) glide(row(node), move.positions.get(move.id));
        move.accepted = accepted;
    }

    async function requestMove(node, target, focus = -1, copy = null) {
        const id = key(node);
        const positions = new Map(nodes().map(item => [key(item), position(row(item))]));
        if (copy) positions.set(id, position(copy));
        stopMotion();
        const move = pending = { id, ...target, positions, focus, copy, source: row(node) };
        if (focus >= 0) status.textContent = '';
        try {
            const text = await events.invokeMethodAsync('MoveAsync', id, target.parent, target.before, focus >= 0);
            // A callback can complete just before Blazor applies its render batch.
            if (pending === move) await new Promise(resolve => requestAnimationFrame(resolve));
            settle(move, true);
            if (move.accepted && text && !signal.aborted) status.textContent = text;
        } catch {
            settle(move, true);
        }
    }

    function keyboard(event) {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        const button = event.target;
        if (!button.matches('a,button') || button.closest('.motion-tree') !== root) return;
        // Alt + Left is also the browser's Back: keep it even while a move is on its way.
        if (event.altKey && event.key.startsWith('Arrow')) event.preventDefault();
        if (drag || pending) return;
        if (!event.altKey) {
            if (!button.matches('.motion-tree-toggle') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            if ((event.key === 'ArrowRight') !== (button.ariaExpanded === 'true')) button.click();
            return;
        }
        const node = button.closest('[data-node]');
        const previous = node.previousElementSibling, next = node.nextElementSibling, owner = parent(node);
        const siblings = key(owner);
        const target = {
            ArrowUp: previous && { parent: siblings, before: key(previous) },
            ArrowDown: next && { parent: siblings, before: key(next.nextElementSibling) },
            ArrowRight: previous && { parent: key(previous), before: null },
            ArrowLeft: owner && { parent: key(parent(owner)), before: key(owner.nextElementSibling) }
        }[event.key];
        if (target) requestMove(node, target, controls(node).indexOf(button));
    }

    function hover(node) {
        if (drag.inside === node) return;
        clearTimeout(drag.open);
        drag.inside?.classList.remove('inside');
        drag.inside = node;
        if (!node) return;
        node.classList.add('inside');
        if (node.firstElementChild.ariaExpanded === 'false') {
            drag.open = setTimeout(() => events.invokeMethodAsync('OpenAsync', key(node.parentElement)).catch(() => {}), 600);
        }
    }

    function between(y, indent, owner, before) {
        const rect = root.getBoundingClientRect();
        line.style.top = `${y - rect.top}px`;
        line.style.left = `${indent}px`;
        line.hidden = false;
        return { parent: key(owner), before: key(before) };
    }

    function locate() {
        const { x, y, node } = drag;
        const bounds = root.getBoundingClientRect();
        const hit = document.elementFromPoint(Math.max(bounds.left, Math.min(x, bounds.right - 1)), y)?.closest('.motion-tree-row');
        const item = hit?.parentElement;
        const valid = hit && hit.closest('.motion-tree') === root && !node.contains(hit) && !hit.closest('[inert]');
        const rect = hit?.getBoundingClientRect();
        const fraction = valid ? (y - rect.top) / rect.height : 0;
        hover(valid && fraction >= .25 && fraction <= .75 ? hit : null);
        if (y >= bounds.bottom) return between(bounds.bottom, 0, null, null);
        line.hidden = !valid || !!drag.inside;
        if (!valid) return null;
        if (drag.inside) return { parent: key(item), before: null };
        let anchor = item;
        let indent = parseFloat(getComputedStyle(hit).paddingLeft);
        if (fraction < .25) return between(rect.top, indent, parent(item), item);
        // Only a last sibling shares its bottom edge with its parent.
        while (!anchor.nextElementSibling && parent(anchor) && x < bounds.left + indent) {
            anchor = parent(anchor);
            indent = parseFloat(getComputedStyle(row(anchor)).paddingLeft);
        }
        return between(anchor.getBoundingClientRect().bottom, indent, parent(anchor), anchor.nextElementSibling);
    }

    function track() {
        const { copy, x, y, dx, dy, scroller } = drag;
        copy.style.transform = translate(x - dx, y - dy);
        const rect = scroller.getBoundingClientRect();
        const top = Math.max(0, rect.top), bottom = Math.min(innerHeight, rect.bottom);
        const edge = Math.min(36, (bottom - top) / 4);
        const speed = y < top + edge ? -8 : y > bottom - edge ? 8 : 0;
        if (speed) scroller.scrollTop += speed;
        locate();
        drag.frame = requestAnimationFrame(track);
    }

    function start() {
        const source = row(drag.node);
        const rect = source.getBoundingClientRect();
        const copy = drag.copy = source.cloneNode(true);
        copy.inert = true;
        copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
        copy.classList.add('copy');
        copy.style.width = `${rect.width}px`;
        (root.closest('[popover]') ?? document.body).append(copy);
        source.classList.add('dragging');
        drag.dx = drag.startX - rect.left;
        drag.dy = drag.startY - rect.top;
        drag.scroller = scrollParent(root);
        suppressClick = true;
        root.setPointerCapture(drag.pointer);
        track();
    }

    function finish(drop) {
        if (!drag) return;
        clearTimeout(drag.press);
        const { node, copy, pointer } = drag;
        if (copy) {
            cancelAnimationFrame(drag.frame);
            const target = drop && node.isConnected && locate();
            hover(null);
            line.hidden = true;
            if (root.hasPointerCapture(pointer)) root.releasePointerCapture(pointer);
            if (target && target.before !== key(node) &&
                (target.parent !== key(parent(node)) || target.before !== key(node.nextElementSibling))) {
                requestMove(node, target, -1, copy);
            } else {
                row(node)?.classList.remove('dragging');
                if (node.isConnected) glide(row(node), position(copy));
                copy.remove();
            }
        }
        drag = null;
    }

    function down(event) {
        if (!event.isPrimary || event.button !== 0 || drag || pending || event.target.closest('button')) return;
        const hit = event.target.closest('.motion-tree-row');
        if (!hit || hit.closest('.motion-tree') !== root) return;
        const touch = event.pointerType === 'touch';
        const { clientX: x, clientY: y } = event;
        drag = { node: hit.parentElement, pointer: event.pointerId, touch, startX: x, startY: y, x, y };
        if (touch) drag.press = setTimeout(start, 350);
    }

    function pointer(event) {
        if (!drag || drag.pointer !== event.pointerId) return;
        drag.x = event.clientX;
        drag.y = event.clientY;
        if (event.type !== 'pointermove') return finish(event.type === 'pointerup');
        if (!drag.copy && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= 5) {
            if (drag.touch) finish(false);
            else start();
        }
    }

    const observer = new MutationObserver(() => {
        if (root.dataset.effects === 'off') stopMotion();
        if (pending) settle(pending, false);
        if (!drag) return;
        const node = find(key(drag.node));
        if (!node || node.closest('[inert]')) finish(false);
        else if (node !== drag.node) {
            drag.node = node;
            if (drag.copy) row(node).classList.add('dragging');
        }
    });
    observer.observe(root, { subtree: true, childList: true, attributeFilter: ['data-effects', 'inert'] });
    reduced.addEventListener('change', stopMotion, { signal });
    root.addEventListener('keydown', keyboard, { signal });
    root.addEventListener('dragstart', event => event.preventDefault(), { signal });
    root.addEventListener('contextmenu', event => {
        if (drag?.copy) {
            event.preventDefault();
            if (drag.touch) event.stopPropagation();
        } else if (drag?.touch) finish(false);
    }, { capture: true, signal });
    // The browser must be free to scroll until the long press actually succeeds.
    root.addEventListener('touchmove', event => { if (drag?.copy && event.cancelable) event.preventDefault(); }, { passive: false, signal });
    root.addEventListener('pointerdown', down, { signal });
    window.addEventListener('pointerdown', () => suppressClick = false, { capture: true, signal });
    for (const type of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(type, pointer, { capture: true, signal });
    window.addEventListener('click', event => {
        if (!suppressClick || !event.detail) return;
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, { capture: true, signal });
    window.addEventListener('keydown', event => {
        if (drag && event.key === 'Escape') {
            event.preventDefault();
            finish(false);
        }
    }, { capture: true, signal });
    window.addEventListener('blur', () => finish(false), { signal });
    trees.set(id, () => {
        listeners.abort();
        observer.disconnect();
        finish(false);
        pending?.copy?.remove();
        pending?.source.classList.remove('dragging');
        stopMotion();
    });
}

export function dispose(id) {
    trees.get(id)?.();
    trees.delete(id);
}

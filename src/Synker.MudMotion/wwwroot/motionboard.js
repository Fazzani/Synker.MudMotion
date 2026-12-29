const before = new WeakMap();
const boards = new Map();

const effectsOn = root => root.dataset.effects === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches;

// Measured in the board, so that scrolling it changes nothing.
function places(root) {
    const { left, top, right, bottom } = root.getBoundingClientRect();
    return new Map(Array.from(root.querySelectorAll('[data-card]'), card => {
        const box = card.getBoundingClientRect();
        const visible = box.right > left && box.left < right && box.bottom > top && box.top < bottom;
        return [card.dataset.card, { x: box.left - left + root.scrollLeft, y: box.top - top, visible, card }];
    }));
}

function settle(root) {
    const from = before.get(root);
    before.delete(root);
    if (!from || !effectsOn(root)) return;
    for (const [key, to] of places(root)) {
        const old = from.get(key);
        if (!old || !(old.visible || to.visible) || Math.hypot(old.x - to.x, old.y - to.y) < 1) continue;
        to.card.animate(
            [{ translate: `${old.x - to.x}px ${old.y - to.y}px`, opacity: 1 }, { translate: '0 0', opacity: 1 }],
            { duration: 240, easing: 'cubic-bezier(.2, .75, .25, 1)' });
    }
}

export function focusCard(id, key) {
    requestAnimationFrame(() => {
        const root = document.getElementById(id);
        if (root) settle(root);
        const card = root?.querySelector(`[data-card="${CSS.escape(key)}"]`);
        (card ?? root)?.focus({ preventScroll: true });
        card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
}

export function attach(id, events) {
    const root = document.getElementById(id);
    if (!root || boards.has(id)) return;
    const listeners = new AbortController();
    const on = (name, callback, options) => root.addEventListener(name, callback, { ...options, signal: listeners.signal });
    // Dragging a selection starts on a text node.
    const cardOf = target => (target.closest ? target : target.parentElement)?.closest('[data-card][draggable=true]');
    // A link that cannot be dragged itself lets its card go.
    const control = target => (target.closest ? target : target.parentElement)?.closest('a:not([draggable=false]),button,input,textarea,select,[role=dialog]');
    let card, target, timer, start, frame, preview, grip, point;

    function mark(column) {
        target?.classList.remove('destination');
        target = column && column !== card?.parentElement ? column : null;
        target?.classList.add('destination');
    }

    function columnAt(x, y) {
        const column = document.elementFromPoint(x, y)?.closest('[data-column]');
        return column?.closest('.motion-board') === root ? column : null;
    }

    function clear() {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        mark(null);
        card?.classList.remove('held');
        preview?.remove();
        root.classList.remove('moving');
        start = card = point = preview = null;
    }

    function move(item, column) {
        if (effectsOn(root)) {
            const from = places(root);
            // The source stays in its column. The animation starts from the preview under the pointer.
            if (point) {
                const { left, top } = root.getBoundingClientRect();
                from.set(item.dataset.card, { x: point.x - grip.x - left + root.scrollLeft, y: point.y - grip.y - top, visible: true });
            }
            before.set(root, from);
        }
        events.invokeMethodAsync('Move', item.dataset.card, column).catch(() => before.delete(root));
    }

    function drop() {
        if (card && target) move(card, Number(target.dataset.column));
        clear();
    }

    function follow(x, y) {
        cancelAnimationFrame(frame);
        const { left, right } = root.getBoundingClientRect();
        const speed = x < left + 36 ? -7 : x > right - 36 ? 7 : 0;
        function tick() {
            if (!root.isConnected) return clear();
            const previous = root.scrollLeft;
            root.scrollLeft += speed;
            mark(columnAt(x, y));
            if (previous !== root.scrollLeft) frame = requestAnimationFrame(tick);
        }
        tick();
    }

    on('keydown', e => {
        if (e.key === 'Escape') clear();
        const item = cardOf(e.target);
        if (item !== e.target || !e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const direction = getComputedStyle(root).direction === 'rtl' ? -1 : 1;
        const column = Number(item.parentElement.dataset.column) + direction * step;
        if (root.querySelector(`[data-column="${column}"]`)) move(item, column);
    });

    on('dragstart', e => {
        if (start || control(e.target) || !cardOf(e.target)) return e.preventDefault();
        card = cardOf(e.target);
        const box = card.getBoundingClientRect();
        grip = { x: e.clientX - box.left, y: e.clientY - box.top };
        root.classList.add('moving');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', card.dataset.card);
    });
    on('dragover', e => {
        if (!card) return;
        e.preventDefault();
        follow(e.clientX, e.clientY);
    });
    on('dragleave', e => {
        if (root.contains(e.relatedTarget)) return;
        cancelAnimationFrame(frame);
        mark(null);
    });
    on('drop', e => {
        if (!card) return;
        e.preventDefault();
        mark(columnAt(e.clientX, e.clientY));
        point = { x: e.clientX, y: e.clientY };
        drop();
    });
    on('dragend', clear);

    // Let a swipe scroll normally until a stationary long press takes over.
    on('touchstart', e => {
        clear();
        const item = cardOf(e.target);
        if (!item || control(e.target) || e.touches.length !== 1) return;
        start = e.touches[0];
        timer = setTimeout(() => {
            const box = item.getBoundingClientRect();
            card = item;
            preview = item.cloneNode(true);
            preview.inert = true;
            preview.removeAttribute('data-card');
            preview.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
            preview.classList.add('drag-preview');
            preview.style.width = `${box.width}px`;
            preview.style.translate = `${box.left}px ${box.top}px`;
            root.append(preview);
            grip = { x: start.clientX - box.left, y: start.clientY - box.top };
            card.classList.add('held');
            root.classList.add('moving');
        }, 400);
    }, { passive: true });
    on('contextmenu', e => { if (start) e.preventDefault(); });
    on('touchmove', e => {
        if (!start) return;
        const { clientX: x, clientY: y } = e.touches[0];
        if (!card) {
            if (Math.hypot(x - start.clientX, y - start.clientY) > 8) clear();
            return;
        }
        e.preventDefault();
        point = { x, y };
        preview.style.translate = `${x - grip.x}px ${y - grip.y}px`;
        follow(x, y);
    }, { passive: false });
    on('touchend', e => {
        if (card) {
            e.preventDefault();
            const finger = e.changedTouches[0];
            if (finger) {
                point = { x: finger.clientX, y: finger.clientY };
                mark(columnAt(point.x, point.y));
            }
        }
        drop();
    });
    on('touchcancel', clear);
    boards.set(id, () => {
        listeners.abort();
        clear();
        before.delete(root);
    });
}

export function dispose(id) {
    boards.get(id)?.();
    boards.delete(id);
}

const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// The renderer has already patched the DOM when the observer runs. Keep the last
// layout and sample any interrupted transition before measuring the next one.
function currentBox(item) {
    const progress = item.move?.effect.getComputedTiming().progress;
    if (progress == null) return item.box;
    const box = {};
    for (const key in item.box)
        box[key] = item.from[key] + (item.box[key] - item.from[key]) * progress;
    return box;
}

function measure(node, scroll) {
    const rect = node.getBoundingClientRect();
    if (!rect.width) return null;
    const style = getComputedStyle(node);
    const matrix = style.transform === 'none' ? new DOMMatrix() : new DOMMatrix(style.transform);
    const scale = matrix.a;
    return {
        bottom: rect.bottom + scroll, width: rect.width / scale, height: rect.height / scale,
        scale, offset: matrix.f, opacity: Number(style.opacity), content: node.inert ? 0 : 1
    };
}

function frame(box, target) {
    return {
        transform: `translateY(${box.bottom - target.bottom + target.offset}px) scale(${box.scale})`,
        width: `${box.width}px`, height: `${box.height}px`, opacity: box.opacity,
        marginTop: `${target.height - box.height}px`
    };
}

class Toaster extends HTMLElement {
    items = new Map();
    observer = new MutationObserver(records => {
        if (records.some(r => r.target === this || r.attributeName === 'data-revision')) this.layout();
    });

    get motion() { return !reduced.matches && this.dataset.motionEffects !== 'off'; }

    connectedCallback() {
        this.listeners = new AbortController();
        const { signal } = this.listeners;
        const on = (target, type, fn) => target.addEventListener(type, fn, { signal });
        this.observer.observe(this, { childList: true, subtree: true, attributeFilter: ['data-revision', 'data-motion-effects'] });
        on(window, 'resize', () => this.layout());
        on(reduced, 'change', () => this.layout());
        on(document, 'visibilitychange', () => this.sync());
        on(this, 'pointerenter', e => {
            if (e.pointerType === 'touch') return;
            clearTimeout(this.collapse);
            this.hover = true;
            // Keep the overflow button under the pointer until the click lands.
            if (this.querySelector('.toast-more:hover')) this.sync();
            else this.layout();
        });
        on(this, 'pointerleave', e => {
            if (e.pointerType === 'touch') return;
            this.hover = false;
            if (this.hasAttribute('data-expanded')) {
                this.collapse = setTimeout(() => this.layout(), 300);
            } else this.sync();
        });
        on(this, 'mousedown', e => {
            if (e.target.closest('.toast-more')) e.preventDefault();
        });
        on(this, 'focusin', e => {
            if (e.relatedTarget && !this.contains(e.relatedTarget)) this.origin = e.relatedTarget;
            this.focused = e.target.matches(':focus-visible') ? e.target.closest('.toast') : null;
            this.layout();
        });
        on(this, 'focusout', () => queueMicrotask(() => {
            // Still here: the focus left on purpose. A removed message keeps it for the next layout.
            if (this.contains(this.focused) && !this.focused.matches(':focus-within')) this.focused = null;
            if (this.isConnected && !this.matches(':focus-within')) this.layout();
        }));
        on(this, 'keydown', e => {
            if (e.key !== 'Escape') return;
            const close = e.target.closest('.toast')?.querySelector('.toast-close:not([hidden])');
            if (!close) return;
            e.stopPropagation();
            e.preventDefault();
            close.click();
        });
        on(this, 'click', e => {
            if (!e.target.closest('.toast-more')) return;
            this.tapped = !this.hover && e.detail > 0;
            this.toggleAttribute('data-all', true);
            this.layout();
            const next = this.querySelector('.toast:nth-child(4)');
            (next?.querySelector('button:not([hidden]):enabled') ?? next)?.focus();
        });
        on(document, 'pointerdown', e => {
            if (this.contains(e.target) || !this.tapped) return;
            this.tapped = false;
            this.layout();
        });
        on(this, 'pointerdown', e => this.start(e));
        on(this, 'pointermove', e => this.drag(e));
        on(this, 'pointerup', e => this.end(e));
        on(this, 'pointercancel', e => this.end(e));
        this.layout();
    }

    disconnectedCallback() {
        this.listeners.abort();
        this.observer.disconnect();
        clearTimeout(this.collapse);
        for (const item of this.items.values()) {
            item.clock?.cancel();
            item.move?.cancel();
            item.ghost?.remove();
        }
        this.items.clear();
    }

    // A message closed from the keyboard hands the focus to its neighbor, and the last one to where it came from.
    heir() {
        const closed = this.focused;
        if (!closed || this.contains(closed)) return null;
        this.focused = null;
        if (document.activeElement !== document.body) return null;
        const order = [...this.items.keys()].sort((a, b) => this.items.get(a).index - this.items.get(b).index);
        const at = order.indexOf(closed);
        const here = node => node.parentNode === this;
        const next = order.slice(at + 1).find(here) ?? order.slice(0, Math.max(0, at)).findLast(here);
        return next ? next.querySelector('.toast-close:not([hidden])') ?? next.querySelector('button:enabled') ?? next : this.origin;
    }

    layout() {
        const nodes = [...this.querySelectorAll(':scope > .toast')];
        const heir = this.heir();
        if (nodes.length <= 1) this.tapped = false;
        if (!nodes.length) this.hover = false;
        if (this.touch && !this.contains(this.touch.node)) this.touch = null;
        const expanded = nodes.length > 1 && (this.hover || this.tapped || this.matches(':focus-within') || this.contains(heir));
        const toggle = expanded !== this.hasAttribute('data-expanded');
        this.toggleAttribute('data-expanded', expanded);
        if (!expanded || nodes.length <= 3) this.removeAttribute('data-all');
        const all = this.hasAttribute('data-all');
        for (const [node, item] of this.items) {
            item.from = currentBox(item);
            item.move?.cancel();
            item.move = null;
            if (node.parentNode === this) continue;
            if (this.motion && item.from) this.depart(item, node.cloneNode(true), false);
            item.clock?.cancel();
            this.items.delete(node);
        }
        nodes.forEach((node, i) => { node.inert = i > 0 && (!expanded || (i >= 3 && !all)); });
        const boxes = nodes.map(node => measure(node, this.scrollTop));
        nodes.forEach((node, i) => {
            const item = this.items.get(node) ?? {};
            this.items.set(node, item);
            const { revision, count } = node.dataset;
            const updated = item.revision !== revision;
            item.box = boxes[i];
            item.index = i;
            if (this.motion && item.box) {
                const duplicate = updated && Number(count) > Number(item.count);
                const delay = toggle ? Math.min(i, 2) * 25 : 0;
                this.move(node, item, toggle && expanded ? 300 : 250, delay, updated, duplicate);
            }
            if (updated) {
                item.revision = revision;
                item.count = count;
                item.clock?.cancel();
                item.clock = this.countdown(node);
                item.snapshot = node.cloneNode(true);
                item.started = performance.now();
            }
        });
        this.sync();
        heir?.focus();
    }

    move(node, item, duration, delay, updated, duplicate) {
        const { from, box } = item;
        const body = node.querySelector('.toast-body');
        if (!from) {
            item.from = { ...box, bottom: box.bottom + 24, scale: .94, opacity: 0 };
            duration = 280;
        } else if (updated && !duplicate && from.content && box.content) {
            this.depart(item, item.snapshot, true);
            body.animate([{ opacity: 0, transform: 'translateY(4px)' }, {}], { duration: 160, delay: 90, fill: 'backwards' });
            node.querySelector('.toast-action')?.animate([{ opacity: 0 }, {}], { duration: 90, delay: 160, fill: 'backwards' });
        } else if (duplicate) {
            node.querySelector('.toast-count')?.animate([{ opacity: 0, transform: 'scale(.85)' }, {}], { duration, easing: ease });
        } else if (from.content !== box.content) {
            body.animate([{ opacity: from.content }, { opacity: box.content }], { duration, delay, fill: 'backwards', easing: ease });
        } else if (Object.keys(box).every(key => from[key] === box[key])) return;
        item.move = node.animate([frame(item.from, box), frame(box, box)], { duration, delay, fill: 'backwards', easing: ease });
        item.move.onfinish = () => this.sync();
    }

    depart(item, copy, morph) {
        const box = item.from;
        item.ghost?.remove();
        item.ghost = copy;
        copy.inert = true;
        copy.removeAttribute('data-id');
        copy.setAttribute('aria-hidden', 'true');
        Object.assign(copy.style, {
            position: 'fixed', pointerEvents: 'none', left: '50%', zIndex: getComputedStyle(this).zIndex,
            bottom: `${innerHeight - box.bottom + this.scrollTop}px`, width: `${box.width}px`, height: `${box.height}px`,
            opacity: box.opacity, transform: `translateX(-50%) scale(${box.scale})`
        });
        copy.querySelector('.toast-body').style.opacity = box.content;
        if (morph) Object.assign(copy.style, { background: 'none', boxShadow: 'none', borderColor: 'transparent' });
        document.body.append(copy);
        if (morph && copy.dataset.severity === 'Loading') {
            for (const animation of copy.querySelector('.toast-icon').getAnimations({ subtree: true })) {
                if (animation.effect.getTiming().iterations !== Infinity) continue;
                animation.currentTime = (performance.now() - item.started) % 900;
                animation.playbackRate = (900 - animation.currentTime) / 120;
            }
        }
        const ring = copy.querySelector('.toast-ring');
        if (ring && item.clock) ring.style.strokeDashoffset = -item.clock.effect.getComputedTiming().progress;
        const end = morph ? 'translateY(-4px)' : 'translateY(12px) scale(.96)';
        const animation = copy.animate([{}, { opacity: 0, transform: `translateX(-50%) ${end}` }],
            { duration: morph ? 130 : 180, easing: 'cubic-bezier(0.4, 0, 1, 1)' });
        const { signal } = this.listeners;
        const remove = () => {
            copy.remove();
            signal.removeEventListener('abort', remove);
            if (item.ghost === copy) item.ghost = null;
        };
        animation.onfinish = animation.oncancel = remove;
        signal.addEventListener('abort', remove, { once: true });
    }

    // One monotonic browser timeline drives both the ring and dismissal.
    countdown(node) {
        const duration = Number(node.dataset.duration);
        if (!(duration > 0)) return null;
        const ring = node.querySelector('.toast-ring');
        const clock = ring.animate({ strokeDashoffset: [0, -1] }, { duration, fill: 'both' });
        clock.pause();
        clock.onfinish = () => {
            if (this.items.get(node)?.clock === clock) node.querySelector('.toast-close').click();
        };
        return clock;
    }

    sync() {
        const paused = document.hidden || this.hasAttribute('data-expanded') || this.touch;
        for (const [node, { clock, move, box }] of this.items) {
            if (!clock || clock.playState === 'finished') continue;
            const hold = paused || !box || node.inert || move?.playState === 'running'
                || (this.hover && !node.hasAttribute('data-no-hover'))
                || (node.matches(':focus-within') && !node.hasAttribute('data-no-focus'));
            if (hold && clock.playState === 'running') clock.pause();
            if (!hold && clock.playState === 'paused') clock.play();
        }
    }

    start(e) {
        const node = e.target.closest('.toast');
        if (!node || !e.isPrimary || e.pointerType !== 'touch') return;
        this.touch = { node, id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp,
            width: node.offsetWidth, dismissible: !node.querySelector('.toast-close').hidden };
        this.sync();
    }

    drag(e) {
        const touch = this.touch;
        if (touch?.id !== e.pointerId || !touch.dismissible) return;
        const dx = e.clientX - touch.x;
        if (!touch.swiping) {
            if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(e.clientY - touch.y)) return;
            touch.swiping = true;
            touch.node.setPointerCapture(e.pointerId);
        }
        touch.node.style.translate = `${dx}px`;
        touch.node.style.opacity = Math.max(.15, 1 - Math.abs(dx) / touch.width);
    }

    end(e) {
        const touch = this.touch;
        if (touch?.id !== e.pointerId) return;
        this.touch = null;
        const { node, swiping, width } = touch;
        const distance = Math.abs(e.clientX - touch.x);
        const released = e.type === 'pointerup';
        if (swiping) {
            if (released && (distance > width * .3 || (distance > 20 && distance / (e.timeStamp - touch.time) > .5))) {
                node.querySelector('.toast-close').click();
            } else {
                const from = { translate: node.style.translate, opacity: node.style.opacity };
                node.style.translate = node.style.opacity = '';
                if (this.motion) node.animate([from, {}], { duration: 180, easing: ease });
            }
        } else if (released && !e.target.closest('button') && distance < 8 && Math.abs(e.clientY - touch.y) < 8) {
            this.tapped = true;
            this.layout();
        }
        this.sync();
    }
}

customElements.define('sn-toaster', Toaster);

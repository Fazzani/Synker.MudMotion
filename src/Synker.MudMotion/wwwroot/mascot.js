const motte = 'M12 60C12 43 23 25 40 22C49 20 55 23 64 25C77 28 87 39 90 54C94 71 85 81 70 84C55 88 34 87 22 81C14 77 10 69 12 60Z';

class MotionMascot extends HTMLElement {
    static observedAttributes = ['data-mascot-state', 'data-motion-effects', 'data-size', 'data-color', 'data-shape', 'data-texture'];
    reduced = matchMedia('(prefers-reduced-motion: reduce)');
    observer = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        this.refresh();
    });

    connectedCallback() {
        this.reduced.addEventListener('change', this.refresh);
        this.observer.observe(this);
    }

    disconnectedCallback() {
        this.visible = false;
        this.observer.disconnect();
        this.reduced.removeEventListener('change', this.refresh);
        this.stop();
    }

    attributeChangedCallback() {
        this.refresh();
    }

    stop() {
        cancelAnimationFrame(this.frame);
        this.dataset.animating = 'false';
    }

    refresh = async () => {
        this.stop();
        if (!this.visible || !this.isConnected || !Number(this.dataset.size)) return;
        const { Sim, restPose, draw, OVERSCAN, RISE, botAvatarPresets, SHAPE_PATHS, SHAPE_PARTS, autoInk } =
            await import('./bot-avatars.min.js');
        if (!this.visible || !this.isConnected) return;
        this.stop();
        const shape = Object.hasOwn(botAvatarPresets, this.dataset.shape) ? this.dataset.shape : 'pebble';
        const preset = botAvatarPresets[shape];
        const palette = getComputedStyle(this).getPropertyValue(`--mud-palette-${this.dataset.color}`).trim();
        const color = palette || (shape === 'pebble' ? '#91c86c' : preset.color);
        const body = {
            ...preset, color, ink: autoInk(color), shading: this.dataset.texture, typeKey: shape,
            path: new Path2D(shape === 'pebble' ? motte : SHAPE_PATHS[shape]),
            parts: SHAPE_PARTS[shape]?.split(/(?=M)/).filter(Boolean).map(path => new Path2D(path))
        };
        const size = Number(this.dataset.size);
        if (!size) return;
        const canvas = this.querySelector('canvas');
        const box = size * OVERSCAN;
        // Bound the backing buffer even when the editable example requests a huge size.
        canvas.width = canvas.height = Math.min(2048, Math.round(box * Math.min(devicePixelRatio, 2)));
        // Relative to the element, which shrinks with a narrow container.
        canvas.style.width = `${OVERSCAN * 100}%`;
        canvas.style.top = `${((1 - OVERSCAN) / 2 - RISE) * 100}%`;
        const ctx = canvas.getContext('2d');
        ctx.scale(canvas.width / box, canvas.height / box);
        const value = this.dataset.mascotState;
        const state = value === 'working' || value === 'sleeping' ? value : 'default';
        const pose = restPose(state);
        if (value === 'success') Object.assign(pose, { w: [0, 1, 0], laugh: 1, pitch: .12 });
        if (value === 'error') Object.assign(pose, { roll: -.24, pitch: -.24, eyeOpen: .65 });
        if (this.reduced.matches || this.dataset.motionEffects === 'off' || value === 'success' || value === 'error') {
            draw(ctx, size, pose, { ...body, still: true });
            return;
        }
        this.dataset.animating = 'true';
        const sim = new Sim(Math.random(), state);
        let last = performance.now();
        const tick = now => {
            sim.update(Math.min(.05, Math.max(0, now - last) / 1000));
            last = now;
            draw(ctx, size, sim.pose, body);
            this.frame = requestAnimationFrame(tick);
        };
        this.frame = requestAnimationFrame(tick);
    };
}

customElements.define('motion-mascot', MotionMascot);

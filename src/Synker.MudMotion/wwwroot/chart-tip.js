class MotionChartTip extends HTMLElement {
    #index = -1;
    #events;
    #host;
    #range;
    #labels;
    #width = 0;
    #resize = new ResizeObserver(() => {
        if (this.#labels.clientWidth !== this.#width) this.#fit();
    });
    #changes = new MutationObserver(records => {
        // Animated label numbers rewrite their text every frame; only real data changes reset the tip.
        // Text writes report either the text node (characterData) or the animated span itself (childList).
        if (records.every(record => (record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target)
            ?.closest('.motion-chart-number__animated'))) return;
        if (this.hasAttribute('data-samples')) this.#range = JSON.parse(this.dataset.samples);
        this.#clear();
        if (this.#labels) this.#fit();
    });

    connectedCallback() {
        this.#host = this.parentElement;
        this.#events = new AbortController();
        const options = { signal: this.#events.signal };
        this.#host.addEventListener('pointermove', this.#point, options);
        this.#host.addEventListener('pointerdown', event => {
            this.#point(event);
            if (event.pointerType === 'touch') {
                document.addEventListener('pointerdown', this.#clear, { ...options, once: true, capture: true });
            }
        }, options);
        this.#host.addEventListener('pointerleave', event => {
            if (event.pointerType !== 'touch') this.#clear();
        }, options);
        this.#host.addEventListener('pointercancel', this.#clear, options);
        this.#host.addEventListener('focusout', this.#clear, options);
        this.#host.addEventListener('keydown', this.#key, options);
        if (this.hasAttribute('data-samples')) {
            this.#range = JSON.parse(this.dataset.samples);
            this.#changes.observe(this, { attributes: true, attributeFilter: ['data-samples'] });
        } else {
            this.#host.tabIndex = 0;
            const labels = this.#host.querySelector('.motion-chart-labels');
            if (labels) this.#changes.observe(labels, { childList: true, characterData: true, subtree: true });
            if (labels && this.#host.dataset.motionChart !== 'donut') {
                this.#labels = labels;
                this.#resize.observe(labels);
            }
        }
    }

    disconnectedCallback() {
        this.#events.abort();
        if (!this.#range) this.#host.removeAttribute('tabindex');
        this.#changes.disconnect();
        this.#resize.disconnect();
        this.#labels = null;
        this.#clear();
    }

    // Shows every label, or one out of n so that no word or number is cut. The tip still reads them all.
    #fit() {
        const labels = this.#labels;
        const items = [...labels.children];
        this.#width = labels.clientWidth;
        if (!this.#width || !items.length) return;
        labels.dataset.step = '';
        labels.toggleAttribute('data-measuring', true);
        const widest = Math.max(...items.map(item => item.offsetWidth)) + 6;
        labels.removeAttribute('data-measuring');
        const column = this.#width / items.length;
        const step = Math.min(items.length, Math.max(1, Math.ceil(widest / column)));
        labels.dataset.step = step;
        // The labels nearest to the edges stay inside the chart, with the same margin on both sides.
        const last = items.length - 1;
        const lead = step > 1 ? Math.max(0, Math.ceil((widest - 6) / 2 / column - .5)) : 0;
        const room = last - 2 * lead;
        const first = room < 0 ? last >> 1 : lead + (room % step >> 1);
        items.forEach((item, i) => item.toggleAttribute('data-skipped',
            i < first || i > Math.max(first, last - lead) || (i - first) % step !== 0));
    }

    #clear = () => {
        this.#host.querySelectorAll('[data-inspected]').forEach(item => item.removeAttribute('data-inspected'));
        this.#host.style.removeProperty('--inspect-x');
        this.hidden = true;
        this.#index = -1;
    };

    #key = event => {
        if (event.key === 'Escape') return this.#clear();
        if (this.#range || event.altKey || event.ctrlKey || event.metaKey) return;
        const last = this.#host.querySelector('.motion-chart-labels').childElementCount - 1;
        const positions = { ArrowLeft: this.#index - 1, ArrowRight: this.#index + 1, Home: 0, End: last };
        if (!Object.hasOwn(positions, event.key)) return;
        event.preventDefault();
        this.#show(Math.max(0, Math.min(last, positions[event.key])));
    };

    #point = event => {
        const target = event.target.closest('[data-chart-index]');
        if (target) return this.#show(Number(target.dataset.chartIndex));
        if (this.#host.dataset.motionChart === 'donut') return this.#clear();
        const plot = this.#host.querySelector('svg').getBoundingClientRect();
        const fraction = Math.max(0, Math.min(1, (event.clientX - plot.left) / plot.width));
        const count = this.#range?.length ?? this.#host.querySelector('.motion-chart-labels').childElementCount;
        this.#show(this.#range ? Math.round(fraction * (count - 1)) : Math.min(count - 1, Math.floor(fraction * count)));
    };

    #show(index) {
        if (index === this.#index) return;
        this.#clear();
        this.#index = index;
        const host = this.#host.getBoundingClientRect();
        let x, y;
        if (this.#range) {
            x = host.width * (this.#range.length === 1 ? .5 : index / (this.#range.length - 1));
            y = 0;
            this.#host.style.setProperty('--inspect-x', `${x}px`);
            this.textContent = this.#range[index];
        } else {
            const label = this.#host.querySelector('.motion-chart-labels').children[index];
            const mark = this.#host.querySelectorAll('.motion-chart-point, .motion-chart-bar, .motion-chart-segment')[index];
            if (!mark || !label) return;
            mark.setAttribute('data-inspected', '');
            label.setAttribute('data-inspected', '');
            const box = mark.getBoundingClientRect();
            x = box.left + box.width / 2 - host.left;
            y = box.top - host.top;
            this.textContent = [...label.children]
                .map(el => (el.querySelector('.motion-chart-number__exact') ?? el).textContent.trim())
                .filter(Boolean).join(' · ');
        }
        this.hidden = false;
        this.style.left = `${Math.max(0, Math.min(host.width - this.offsetWidth, x - this.offsetWidth / 2))}px`;
        this.style.top = `${y - this.offsetHeight - 8}px`;
    }
}

customElements.define('motion-chart-tip', MotionChartTip);
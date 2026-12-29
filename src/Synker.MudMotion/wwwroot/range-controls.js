// Let the browser track fractional positions while dragging. Only commit whole samples to Blazor.
class MotionRangeControls extends HTMLElement {
    static observedAttributes = ['data-labels'];
    #labels = [];
    #before = '';

    attributeChangedCallback(name, previous, value) {
        this.#labels = JSON.parse(value);
    }

    constructor() {
        super();
        this.addEventListener('pointerdown', ({ target }) => {
            if (!(target instanceof HTMLInputElement)) return;
            this.#before = target.value;
            target.step = 'any';
        });
        this.addEventListener('input', ({ target }) => this.#preview(target));
        this.addEventListener('change', ({ target }) => this.#snap(target));
        this.addEventListener('pointerup', ({ target }) => this.#snap(target));
        this.addEventListener('pointercancel', ({ target }) => {
            if (target.step === 'any') target.value = this.#before;
            this.#snap(target);
        });
        this.addEventListener('keydown', ({ target }) => this.#snap(target));
    }

    #snap(input) {
        if (input.step !== 'any') return;
        input.value = Math.round(input.valueAsNumber);
        input.step = '1';
        this.#preview(input);
    }

    #preview(input) {
        const [start, end] = this.querySelectorAll('input');
        const value = input.valueAsNumber;
        const side = input === start ? 'start' : 'end';
        this.parentElement.style.setProperty(`--range-${side}`, `${value * 100 / end.max}%`);
        const bounds = this.parentElement.querySelectorAll('.motion-range-preview__bounds strong');
        const label = bounds[input === start ? 0 : 1].firstChild;
        const text = this.#labels[Math.round(value)];
        if (label && label.nodeValue !== text) label.nodeValue = text;
    }
}

customElements.define('motion-range-controls', MotionRangeControls);

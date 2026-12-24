// A top-layer popover keeps names readable even inside a scrolling table or dialog.
class MotionAvatarGroup extends HTMLElement {
    #open;
    #events;
    #hovered;
    #focused;

    constructor() {
        super();
        this.onpointerover = event => {
            if (event.pointerType === 'touch') return;
            const button = event.target.closest('button');
            if (button) this.#show(this.#hovered = button);
        };
        this.onpointerleave = event => {
            if (event.pointerType === 'touch') return;
            this.#hovered = null;
            this.#show(this.#focused);
        };
        this.addEventListener('focusin', event => {
            if (event.target.matches('button:focus-visible')) this.#show(this.#focused = event.target);
        });
        this.addEventListener('focusout', event => {
            if (event.relatedTarget && event.relatedTarget === this.#open?.nextElementSibling) return;
            this.#focused = null;
            this.#show(this.#hovered);
        });
        this.onclick = event => {
            const button = event.target.closest('button');
            if (button) this.#show(button === this.#open && button !== this.#hovered && event.detail ? null : button);
        };
    }

    disconnectedCallback() {
        this.#dismiss();
    }

    #dismiss = () => {
        this.#focused = this.#hovered = null;
        this.#show(null);
    };

    #show(button) {
        if (button === this.#open) return;
        this.#events?.abort();
        if (this.#open) {
            const old = this.#open.nextElementSibling;
            this.#open.parentElement?.removeAttribute('data-active');
            if (this.#open.hasAttribute('aria-controls')) this.#open.setAttribute('aria-expanded', 'false');
            old?.hidePopover?.();
            if (old) old.hidden = true;
        }
        this.#open = button;
        if (!button?.isConnected) return;

        this.#events = new AbortController();
        const options = { signal: this.#events.signal, capture: true };
        const panel = button.nextElementSibling;
        button.parentElement.setAttribute('data-active', '');
        if (button.hasAttribute('aria-controls')) button.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
        panel.showPopover?.();
        panel.scrollTop = 0;
        const place = () => {
            if (!button.isConnected) return this.#dismiss();
            const rect = button.getBoundingClientRect();
            if (rect.bottom <= 0 || rect.top >= innerHeight) {
                if (button === this.#focused) return;
                return this.#dismiss();
            }
            const above = rect.top - 8;
            const below = innerHeight - rect.bottom - 8;
            panel.style.maxHeight = Math.min(innerHeight * .45, Math.max(above, below)) + 'px';
            const x = rect.left + (rect.width - panel.offsetWidth) / 2;
            panel.style.left = Math.max(8, Math.min(x, document.documentElement.clientWidth - panel.offsetWidth - 8)) + 'px';
            panel.style.top = (above >= panel.offsetHeight || above >= below ? rect.top - panel.offsetHeight : rect.bottom) + 'px';
        };
        place();
        window.addEventListener('resize', place, options);
        window.addEventListener('scroll', event => {
            if (event.target !== panel) place();
        }, options);
        document.addEventListener('pointerdown', event => {
            if (!button.parentElement?.contains(event.target)) this.#dismiss();
        }, options);
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                this.#dismiss();
            } else if (event.target === button && panel.scrollHeight > panel.clientHeight &&
                ['ArrowUp', 'ArrowDown'].includes(event.key)) {
                event.preventDefault();
                panel.scrollTop += event.key === 'ArrowDown' ? 32 : -32;
            }
        }, options);
    }
}

customElements.define('motion-avatar-group', MotionAvatarGroup);

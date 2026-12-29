// Keep keyboard handling synchronous, including in static SSR and on slow Blazor Server connections.
class MotionTagInput extends HTMLElement {
    static observedAttributes = ['data-value', 'data-suggestions', 'data-limit'];
    #input;
    #list;
    #field;
    #add;
    #tags = [];
    #events;

    connectedCallback() {
        // Blazor can connect the host before its children are inserted.
        queueMicrotask(() => {
            if (!this.isConnected || this.#events) return;
            this.#events = new AbortController();
            const options = { signal: this.#events.signal };
            const first = !this.#input;
            this.#input = this.querySelector('input[list]');
            this.#field = this.querySelector('input[type=hidden]');
            this.#list = this.querySelector('[role=list]');
            this.#add = this.querySelector('.motion-tag-field > button');
            if (first) this.value = this.dataset.value;
            else this.#refresh();
            this.#input.addEventListener('keydown', event => {
                if (event.isComposing) return;
                if (event.key === 'Enter' || event.key === ',') {
                    event.preventDefault();
                    this.commit();
                } else if (event.key === 'Backspace' && !this.#input.value && this.#tags.length) {
                    event.preventDefault();
                    this.#remove(this.#tags.at(-1));
                }
            }, options);
            this.#input.addEventListener('input', event => {
                this.#add.disabled = !this.#input.value.trim();
                this.#tell('');
                if (event.inputType === 'insertReplacementText' || event.inputType == null) this.commit();
            }, options);
            this.#input.addEventListener('blur', event => {
                if (event.relatedTarget !== this.#add) this.commit();
            }, options);
            this.#add.addEventListener('blur', event => {
                if (event.relatedTarget !== this.#input && this.#input.value) this.commit();
            }, options);
            this.#add.addEventListener('click', () => {
                this.commit();
                this.#input.focus();
            }, options);
            this.#input.form?.addEventListener('reset', event => queueMicrotask(() => {
                if (!event.defaultPrevented) this.value = this.dataset.value;
            }), options);
            // Enhanced navigation merges the server HTML, which has neither the chips nor the suggestions.
            window.Blazor?.addEventListener?.('enhancedload', this.#restore);
        });
    }

    disconnectedCallback() {
        this.#events?.abort();
        this.#events = null;
        window.Blazor?.removeEventListener?.('enhancedload', this.#restore);
    }

    #restore = () => {
        if (this.#list.querySelectorAll('[data-state=visible]').length !== this.#tags.length) this.#draw(this.#tags);
        this.#refresh();
    };

    attributeChangedCallback(name, before, after) {
        if (!this.#input || before === after) return;
        if (name !== 'data-value') this.#refresh();
        else if (after !== this.value) this.value = after;
    }

    get value() { return this.#tags.join(','); }

    set value(text) {
        if (!this.#input) { this.dataset.value = text || ''; return; }
        this.#input.value = '';
        this.#draw((text || '').split(','));
        this.#refresh();
    }

    commit() {
        const previous = this.value;
        const text = this.#input.value;
        if (!text) return;
        // The limit is per tag, so the field itself takes a whole pasted list. What is too long stays there.
        const limit = Number(this.dataset.maxLength);
        const entered = text.split(',').map(tag => tag.trim().replace(/\s+/g, ' '));
        for (const tag of entered) if (tag.length <= limit) this.#append(tag, true);
        this.#input.value = this.#full ? '' : entered.filter(tag => tag.length > limit).join(', ');
        this.#refresh();
        if (previous !== this.value) this.#field.dispatchEvent(new Event('change', { bubbles: true }));
    }

    #draw(tags) {
        this.#tags = [];
        this.#list.replaceChildren();
        for (const tag of tags) this.#append(tag.trim(), false);
    }

    #append(tag, animate) {
        if (!tag || this.#tags.some(t => t.toLowerCase() === tag.toLowerCase())) return;
        if (animate && this.#full) return;
        this.#tags.push(tag);
        const row = document.createElement('span');
        row.className = 'motion-tag-chip motion-presence';
        row.setAttribute('role', 'listitem');
        row.dataset.state = 'visible';
        row.dataset.transition = 'scale';
        row.toggleAttribute('data-enter', animate);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '×';
        remove.setAttribute('aria-label', this.dataset.remove + ' ' + tag);
        remove.onclick = () => this.#remove(tag);
        row.append(tag, remove);
        this.#list.append(row);
    }

    #remove(tag) {
        const index = this.#tags.indexOf(tag);
        if (index < 0) return;
        this.#tags.splice(index, 1);
        const row = this.#list.querySelectorAll('[data-state=visible]')[index];
        row.inert = true;
        row.dataset.state = 'exiting';
        Promise.allSettled(row.getAnimations().map(a => a.finished)).then(() => row.remove());
        this.#refresh();
        this.#input.focus();
        this.#field.dispatchEvent(new Event('change', { bubbles: true }));
    }

    get #full() { return this.#tags.length >= Number(this.dataset.limit); }

    #tell(message) {
        const status = this.querySelector('.motion-tag-limit');
        if (status.textContent !== message) status.textContent = message;
    }

    #refresh() {
        this.#field.value = this.value;
        // A disabled field would lose the focus, and Backspace with it.
        const full = this.#full;
        this.#input.readOnly = full;
        this.#input.ariaDisabled = full ? 'true' : null;
        this.#tell(full ? this.dataset.full : this.#input.value.length > Number(this.dataset.maxLength) ? this.dataset.long : '');
        this.#add.disabled = full || !this.#input.value.trim();
        const selected = new Set(this.#tags.map(tag => tag.toLowerCase()));
        const choices = (this.dataset.suggestions || '').split(',').map(tag => tag.trim())
            .filter(tag => tag && !selected.has(tag.toLowerCase()));
        this.querySelector('datalist').replaceChildren(...choices.map(tag => new Option(tag)));
    }
}

customElements.define('motion-tag-input', MotionTagInput);

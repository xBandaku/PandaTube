class PerChannelOverrides extends HTMLButtonElement {
    constructor() {
        super();
        this.action = openList;

        const span = document.createElement('span');
        this.prepend(span);

        let value = {};

        Object.defineProperty(this, 'value', {
            get() {
                return value;
            },
            set(arg) {
                value = arg && typeof arg === 'object' && !Array.isArray(arg) ? arg : {};
                this.updateLabel();
            },
            configurable: true
        });
    }

    updateLabel() {
        const count = Object.keys(this.value || {}).length;
        this.firstElementChild.textContent = count ? String(count) : '';
    }
}

function summarize(entry) {
    if (!entry || typeof entry !== 'object') return '';
    const parts = [];
    if (entry.quality) parts.push(entry.quality);
    if (Object.prototype.hasOwnProperty.call(entry, 'qualityCap')) {
        parts.push(entry.qualityCap ? `cap ${entry.qualityCap}` : 'no cap');
    }
    if (entry.volumeLeveling === true) parts.push('leveling on');
    if (entry.volumeLeveling === false) parts.push('leveling off');
    if (entry.volumeLevelingTarget != null && entry.volumeLevelingTarget !== '') {
        parts.push(`${entry.volumeLevelingTarget} dB`);
    }
    return parts.join(' · ');
}

async function openList() {
    const { showPopup } = await import('/options/options.js');
    const button = this;
    const list = document.createElement('div');
    list.id = 'list';
    list.classList.add('perChannelOverrides');
    list.setAttribute('tabindex', '-1');

    const closeLabel = chrome.i18n.getMessage('close');
    const closeButton = document.createElement('button');
    closeButton.className = 'close';
    closeButton.title = closeLabel;
    closeButton.setAttribute('aria-label', closeLabel);

    const items = document.createElement('div');
    items.className = 'listItems';
    list.append(closeButton, items);
    const channels = Object.keys(button.value || {});

    if (!channels.length) {
        const empty = document.createElement('div');
        empty.classList.add('listItem');
        empty.textContent = chrome.i18n.getMessage('no_channel_overrides') || 'No channel overrides';
        items.appendChild(empty);
    }

    for (const channel of channels) {
        const item = document.createElement('div');
        item.classList.add('listItem');

        const name = document.createElement('span');
        name.textContent = channel;
        name.title = channel;

        const summary = document.createElement('span');
        summary.textContent = summarize(button.value[channel]);

        const clear = document.createElement('button');
        clear.classList.add('tinted', 'delete');
        clear.title = chrome.i18n.getMessage('clear_channel_override') || chrome.i18n.getMessage('delete');
        clear.setAttribute('aria-label', clear.title);
        clear.addEventListener('click', function (e) {
            e.stopPropagation();
            const next = { ...button.value };
            delete next[channel];
            button.value = next;
            item.remove();
            button.dispatchEvent(new Event('input', { bubbles: true }));
        });

        item.append(name, summary, clear);
        items.appendChild(item);
    }

    showPopup(list, button, true);
}

customElements.define('per-channel-overrides', PerChannelOverrides, { extends: 'button' });

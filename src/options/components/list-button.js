import { showPopup } from '/options/options.js';

let list, listType, button;

class ListButton extends HTMLButtonElement {
    constructor() {
        super();

        this.action = openList;
        
        const span = document.createElement('span');
        span.textContent = this.attributes.listType?.value == 'hotkey+number' ? chrome.i18n.getMessage('hotkeys') : '';
        this.prepend(span);

        let value;
    
        Object.defineProperty(this, 'value', {
            get() {
                return value;
            },
            set(arg) {
                value = arg;
            },
            configurable: true
        });
    }
}

function openList() {
    button = this;
    listType = button.attributes.listType?.value;

    list = document.createElement('div');
    list.id = 'list';
    list.setAttribute('tabindex', '-1');
    const closeButton = document.createElement('button');
    closeButton.className = 'close';
    closeButton.title = chrome.i18n.getMessage('close');
    closeButton.setAttribute('aria-label', chrome.i18n.getMessage('close'));

    const search = document.createElement('search');
    search.className = 'list';
    const searchInput = document.createElement('input', { is: 'search-box' });
    search.appendChild(searchInput);

    const items = document.createElement('div');
    items.className = 'listItems';

    const listError = document.createElement('p');
    listError.className = 'listError';
    listError.hidden = true;

    list.append(closeButton, search, items, listError);

    list.addEventListener('click', function (e) {
        if (e.target.closest('.delete')) {
            e.stopPropagation();
            e.target.closest('.listItem').remove();
            listUpdated();
        }
    });

    list.addEventListener('input', function (e) {
        e.stopPropagation();
        if (e.target.matches('.search')) handleSearch(e);
        else listUpdated();
    }, true);

    list.addEventListener('change', function (e) {
        e.stopPropagation();
        if (!e.target.matches('.search')) listUpdated();
    }, true);

    if (button.hasAttribute('enablesearch')) list.classList.add('enableSearch');

    restoreList();
    showPopup(list, button, true);
}

function restoreList() {
    if (button.value) {
        if (listType == 'keyword') {
            const entries = keywordApi()?.migrateKeywordList(button.value) || asKeywordEntries(button.value);
            for (const entry of entries) addItem(document.createElement('div'), null, entry);
        } else {
            for (const key in button.value) addItem(document.createElement('div'), key, button.value[key]);
        }
    }
    addItem(document.createElement('div'));
    if (listType == 'keyword') showKeywordErrors();
}

function addItem(item, value1, value2) {
    item.classList.add('listItem');

    if (listType == 'text+number') item.append(getTextInput(value1), getNumberInput(value2));

    else if (listType == 'hotkey+number') item.append(getSetHotkeyBtn(value1), getNumberInput(value2));

    else if (listType == 'keyword') {
        const entry = typeof value2 === 'object' && value2 ? value2 : { text: value2 || '', mode: 'substring' };
        item.append(getTextInput(entry.text), getModeSelect(entry.mode));
    }

    else item.appendChild(getTextInput(value2));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'tinted delete';
    deleteButton.title = chrome.i18n.getMessage('delete');
    deleteButton.setAttribute('aria-label', chrome.i18n.getMessage('delete'));
    item.appendChild(deleteButton);

    list.lastElementChild.previousElementSibling.appendChild(item);
}

function listUpdated() {
    button.value = listType?.includes('+') ? {} : [];

    const itemsContainer = list.querySelector('.listItems');
    const items = itemsContainer.querySelectorAll('.listItem');

    for (const item of items) if (item.children[0].value) {
        if (listType?.includes('+')) button.value[item.children[0].value] = item.children[1].valueAsNumber || item.children[1].value;
        else if (listType == 'keyword') button.value.push({
            text: item.children[0].value,
            mode: item.children[1].value || 'substring'
        });
        else button.value.push(item.children[0].value);
    }

    if (listType == 'keyword') {
        button.value = keywordApi()?.migrateKeywordList(button.value) || button.value;
        showKeywordErrors();
    }

    if (items[items.length - 1]?.children[0].value || !items.length) {
        addItem(document.createElement('div'));
        list.scrollTo({ top: list.scrollHeight });
    }

    if (!Object.keys(button.value).length) button.value = '';
    button.dispatchEvent(new Event('input', {
        bubbles: true
    }));
}

function handleSearch(e) {
    const els = list.querySelectorAll('.listItem');
    for (const el of els) el.classList.remove('hidden');

    if (e.target.value) {
        const matcher = new RegExp(e.target.value.replaceAll(' ', '.*'), 'i');
        for (const el of els) {
            const extra = el.children[1]?.value || '';
            if (!matcher.test(el.children[0].value + extra)) el.classList.add('hidden');
        }
    }
}

function getNumberInput(value) {
    const number = document.createElement('input');
    number.classList.add('button', 'list');
    number.type = 'number';
    number.placeholder = localizedAttr('number-placeholder');
    number.title = localizedAttr('number-title');
    number.min = button.getAttribute('number-min') ?? '';
    number.step = button.getAttribute('number-step') ?? '';
    number.value = value ?? button.getAttribute('number-value') ?? '';

    return number;
}

function getTextInput(value) {
    const text = document.createElement('input');
    text.classList.add('button', 'list');
    text.type = 'text';
    text.spellcheck = false;
    text.placeholder = localizedAttr('text-placeholder');
    text.title = localizedAttr('text-title');
    text.value = value ?? button.getAttribute('text-value') ?? '';

    return text;
}

function getModeSelect(value) {
    const select = document.createElement('select');
    select.classList.add('button', 'list', 'keywordMode');
    select.title = chrome.i18n.getMessage('keyword_match_mode') || 'Match mode';

    for (const mode of ['substring', 'word', 'regex']) {
        const option = document.createElement('option');
        option.value = mode;
        option.textContent = chrome.i18n.getMessage('keyword_match_' + mode) || mode;
        if ((value || 'substring') == mode) option.selected = true;
        select.appendChild(option);
    }

    return select;
}

function showKeywordErrors() {
    const errorEl = list.querySelector('.listError');
    if (!errorEl) return;

    const api = keywordApi();
    const items = [...list.querySelectorAll('.listItem')];
    let regexCount = 0;
    const messages = [];

    for (const item of items) {
        item.classList.remove('invalid');
        const text = item.children[0]?.value?.trim();
        const mode = item.children[1]?.value || 'substring';
        if (!text) continue;

        const result = api ? api.validateKeywordEntry({ text, mode }, regexCount) : { ok: true };
        if (mode == 'regex' && result.ok) regexCount++;
        if (!result.ok) {
            item.classList.add('invalid');
            messages.push(keywordErrorMessage(result.error, text));
        }
    }

    if (messages.length) {
        errorEl.hidden = false;
        errorEl.textContent = messages[0];
    } else {
        errorEl.hidden = true;
        errorEl.textContent = '';
    }
}

function keywordErrorMessage(code, text) {
    const key = {
        empty: 'keyword_error_empty',
        too_long: 'keyword_error_too_long',
        invalid_regex: 'keyword_error_invalid_regex',
        nested_quantifiers: 'keyword_error_nested_quantifiers',
        too_many_regex: 'keyword_error_too_many_regex'
    }[code] || 'keyword_error_invalid_regex';
    const message = chrome.i18n.getMessage(key) || code;
    return text ? `${text}: ${message}` : message;
}

function keywordApi() {
    return globalThis.pandaTubeKeywordMatch;
}

function asKeywordEntries(list) {
    if (!Array.isArray(list)) return [];
    return list.map(item => typeof item == 'string' ? { text: item, mode: 'substring' } : item).filter(item => item?.text);
}

function localizedAttr(name) {
    const value = button.getAttribute(name) ?? '';
    return (value && chrome.i18n.getMessage(value)) || value;
}

function getSetHotkeyBtn(value) {
    const button = document.createElement('button', { is: 'set-hotkey' });
    button.setAttribute('is', 'set-hotkey');
    if (value) button.value = value;

    return button;
}

customElements.define('list-button', ListButton, { extends: 'button' });

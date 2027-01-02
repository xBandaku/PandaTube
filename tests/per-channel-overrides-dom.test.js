'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

const SRC = path.join(__dirname, '../src/options/components/per-channel-overrides.js');

function loadOverridesList() {
    const messages = {
        close: 'Close',
        no_channel_overrides: 'No channel overrides',
        clear_channel_override: 'Clear channel override',
        delete: 'Delete'
    };
    const shown = [];
    const dom = new JSDOM('<!doctype html><html><body><label><button id="perChannelOverrides"></button></label></body></html>', {
        url: 'https://example.test/options/options.html',
        pretendToBeVisual: true,
        runScripts: 'outside-only'
    });
    const { window } = dom;
    window.chrome = {
        i18n: {
            getMessage(key) {
                return messages[key] || '';
            }
        }
    };

    const source = fs.readFileSync(SRC, 'utf8')
        .replace("const { showPopup } = await import('/options/options.js');", 'const showPopup = globalThis.__showPopup;')
        .replace(
            "customElements.define('per-channel-overrides', PerChannelOverrides, { extends: 'button' });",
            'globalThis.PerChannelOverrides = PerChannelOverrides; globalThis.openPerChannelOverrides = openList;'
        );

    const context = dom.getInternalVMContext();
    context.__showPopup = function (list, button, centered) {
        shown.push({ list, button, centered });
        window.document.body.appendChild(list);
    };
    vm.runInContext(source, context);

    const button = window.document.getElementById('perChannelOverrides');
    let stored = {};
    Object.defineProperty(button, 'value', {
        configurable: true,
        get() {
            return stored;
        },
        set(arg) {
            stored = arg && typeof arg === 'object' && !Array.isArray(arg) ? arg : {};
        }
    });

    return { window, shown, button, PerChannelOverrides: window.PerChannelOverrides, openList: window.openPerChannelOverrides };
}

test('per-channel overrides source builds the list with DOM methods', () => {
    const source = fs.readFileSync(SRC, 'utf8');
    assert.equal(source.includes('insertAdjacentHTML'), false);
    assert.equal(/\binnerHTML\b/.test(source), false);
    assert.equal(/\bouterHTML\b/.test(source), false);
    assert.equal(source.includes("document.createElement('button')"), true);
    assert.equal(source.includes("document.createElement('div')"), true);
    assert.equal(source.includes('list.append(closeButton, items)'), true);
    assert.equal(source.includes('name.textContent = channel'), true);
});

test('opening the overrides list creates the close button and empty state', async () => {
    const env = loadOverridesList();
    const button = env.button;
    button.value = {};

    await env.openList.call(button);

    const list = env.window.document.getElementById('list');
    assert.equal(env.shown.length, 1);
    assert.equal(env.shown[0].centered, true);
    assert.equal(list.classList.contains('perChannelOverrides'), true);
    assert.equal(list.getAttribute('tabindex'), '-1');

    const close = list.querySelector('button.close');
    assert.equal(close.title, 'Close');
    assert.equal(close.getAttribute('aria-label'), 'Close');
    assert.equal(close.childNodes.length, 0);

    const items = list.querySelector('.listItems');
    assert.equal(items.children.length, 1);
    assert.equal(items.children[0].classList.contains('listItem'), true);
    assert.equal(items.children[0].textContent, 'No channel overrides');
});

test('opening the overrides list renders channel rows as text, not HTML', async () => {
    const env = loadOverridesList();
    const button = env.button;
    const hostile = '<img src=x onerror=alert(1)>';
    button.value = {
        [hostile]: { quality: 'hd1080', qualityCap: 'hd720', volumeLeveling: false, volumeLevelingTarget: -18 },
        'Panda Channel': { qualityCap: '', volumeLeveling: true }
    };

    await env.openList.call(button);

    const list = env.window.document.getElementById('list');
    const rows = [...list.querySelectorAll('.listItems > .listItem')];
    assert.equal(rows.length, 2);
    assert.equal(list.querySelector('img'), null);

    assert.equal(rows[0].children[0].textContent, hostile);
    assert.equal(rows[0].children[0].title, hostile);
    assert.equal(rows[0].children[1].textContent, 'hd1080 · cap hd720 · leveling off · -18 dB');
    assert.equal(rows[0].children[2].classList.contains('tinted'), true);
    assert.equal(rows[0].children[2].classList.contains('delete'), true);
    assert.equal(rows[0].children[2].title, 'Clear channel override');

    assert.equal(rows[1].children[0].textContent, 'Panda Channel');
    assert.equal(rows[1].children[1].textContent, 'no cap · leveling on');
});

test('clearing a channel override removes the row and updates the button value', async () => {
    const env = loadOverridesList();
    const button = env.button;
    button.value = {
        'Panda Channel': { quality: 'hd720' },
        'Other Channel': { volumeLeveling: true }
    };

    let inputs = 0;
    button.addEventListener('input', () => { inputs += 1; });

    await env.openList.call(button);
    const firstClear = env.window.document.querySelector('#list .listItem .delete');
    firstClear.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));

    assert.equal(JSON.stringify(button.value), JSON.stringify({ 'Other Channel': { volumeLeveling: true } }));
    assert.equal(env.window.document.querySelectorAll('#list .listItem').length, 1);
    assert.equal(env.window.document.querySelector('#list .listItem span').textContent, 'Other Channel');
    assert.equal(inputs, 1);
});

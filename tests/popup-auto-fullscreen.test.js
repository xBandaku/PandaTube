const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { featureWrite, readToggleState } = require('../src/popup/popup.js');
const { listenForOptionStorageChanges } = require('../src/options/live-sync.js');
const { bootPopup, checkbox, createChromeMock, readLocale, readSrc, toggleCheckbox } = require('./helpers/popup');

const LOCALES_DIR = path.join(__dirname, '../src/_locales');

function localeNames() {
    return fs.readdirSync(LOCALES_DIR).filter(function (name) {
        return fs.existsSync(path.join(LOCALES_DIR, name, 'messages.json'));
    }).sort();
}

function restoreCheckbox(button, setting) {
    if (button?.type === 'checkbox') button.checked = setting === true;
}

describe('popup auto-fullscreen toggle', function () {
    it('is off by default in the popup and options page', async function () {
        const html = readSrc('popup/popup.html');
        assert.match(html, /id="autoFullscreen"/);
        assert.doesNotMatch(html, /id="autoFullscreen"[^>]*checked/);
        assert.doesNotMatch(readSrc('options/tabs/player.html'), /id="autoFullscreen"[^>]*checked/);

        const { document } = await bootPopup({});
        assert.equal(checkbox(document, 'autoFullscreen').checked, false);
        assert.equal(readToggleState({}).autoFullscreen, false);
        assert.equal(readToggleState({ autoFullscreen: 'yes' }).autoFullscreen, false);
    });

    it('writes the existing autoFullscreen storage key from the popup', async function () {
        const { document, mock } = await bootPopup({});

        await toggleCheckbox(document, 'autoFullscreen', true);
        assert.equal(mock.store.autoFullscreen, true);
        assert.deepEqual(mock.writes.at(-1), { autoFullscreen: true });
        assert.deepEqual(featureWrite('autoFullscreen', true), { autoFullscreen: true });
        assert.deepEqual(featureWrite('autoFullscreen', false), { autoFullscreen: false });

        await toggleCheckbox(document, 'autoFullscreen', false);
        assert.equal(mock.store.autoFullscreen, false);
        assert.equal(Object.prototype.hasOwnProperty.call(mock.store, 'autoFullscreenPopup'), false);
    });

    it('reflects an external autoFullscreen storage change in the open popup', async function () {
        const { document, mock } = await bootPopup({ autoFullscreen: false });
        assert.equal(checkbox(document, 'autoFullscreen').checked, false);

        await mock.chrome.storage.local.set({ autoFullscreen: true });
        assert.equal(checkbox(document, 'autoFullscreen').checked, true);

        await mock.chrome.storage.local.set({ autoFullscreen: false });
        assert.equal(checkbox(document, 'autoFullscreen').checked, false);
    });

    it('keeps the popup and options page in sync while both are open', async function () {
        const mock = createChromeMock({ autoFullscreen: false });
        const optionsDom = new JSDOM('<!doctype html><input type="checkbox" id="autoFullscreen">');
        listenForOptionStorageChanges(mock.chrome, optionsDom.window.document, restoreCheckbox);

        const popup = require('../src/popup/popup.js');
        const popupDom = require('./helpers/popup').loadPopupDom();
        await popup.initPopup(popupDom.window.document, mock.chrome);

        await toggleCheckbox(popupDom.window.document, 'autoFullscreen', true);
        assert.equal(mock.store.autoFullscreen, true);
        assert.equal(optionsDom.window.document.getElementById('autoFullscreen').checked, true);

        optionsDom.window.document.getElementById('autoFullscreen').checked = false;
        await mock.chrome.storage.local.set({ autoFullscreen: false });
        assert.equal(checkbox(popupDom.window.document, 'autoFullscreen').checked, false);
        assert.equal(optionsDom.window.document.getElementById('autoFullscreen').checked, false);

        assert.match(readSrc('options/options.js'), /listenForOptionStorageChanges\(chrome, document, restoreSetting\)/);
    });

    it('applies live like the other feature toggles and keeps pause-all interplay', async function () {
        const { document, mock } = await bootPopup({
            pausedSites: { 'www.youtube.com': true }
        });

        assert.equal(checkbox(document, 'pauseAll').checked, true);
        await toggleCheckbox(document, 'autoFullscreen', true);
        assert.equal(mock.store.autoFullscreen, true);
        assert.deepEqual(mock.store.pausedSites, { 'www.youtube.com': true });
        assert.equal(document.getElementById('reloadHint').hidden, true);

        await toggleCheckbox(document, 'pauseAll', true);
        assert.equal(document.getElementById('reloadHint').hidden, false);
        assert.equal(mock.store.autoFullscreen, true);
    });

    it('ships popup_auto_fullscreen in every locale', function () {
        const locales = localeNames();
        assert.deepEqual(locales, ['de', 'en', 'pt_BR']);

        for (const locale of locales) {
            const messages = readLocale(locale);
            const keys = Object.keys(messages);
            assert.equal(typeof messages.popup_auto_fullscreen?.message, 'string', `${locale} missing popup_auto_fullscreen`);
            assert.equal(messages.popup_auto_fullscreen.message.length > 0, true);
            assert.equal(keys.indexOf('popup_auto_fullscreen'), keys.indexOf('auto_fullscreen') + 1);
        }

        assert.equal(readLocale('en').popup_auto_fullscreen.message, 'Auto fullscreen');
        assert.equal(readLocale('de').popup_auto_fullscreen.message, 'Vollbild automatisch');
        assert.equal(readLocale('pt_BR').popup_auto_fullscreen.message, 'Tela cheia automática');
    });
});

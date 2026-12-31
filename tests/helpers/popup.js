const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '../..');
const SRC = path.join(ROOT, 'src');

function readSrc(relativePath) {
    return fs.readFileSync(path.join(SRC, relativePath), 'utf8');
}

function readLocale(locale) {
    return JSON.parse(fs.readFileSync(path.join(SRC, '_locales', locale, 'messages.json'), 'utf8'));
}

function createChromeMock(initialSettings = {}, messages = readLocale('en')) {
    const store = { ...initialSettings };
    const listeners = [];
    const writes = [];
    let openedOptions = 0;

    const chrome = {
        i18n: {
            getMessage(key) {
                return messages[key]?.message || '';
            }
        },
        runtime: {
            openOptionsPage() {
                openedOptions += 1;
            }
        },
        storage: {
            local: {
                async get() {
                    return { ...store };
                },
                async set(values) {
                    const changes = {};
                    for (const [key, value] of Object.entries(values)) {
                        changes[key] = { oldValue: store[key], newValue: value };
                        store[key] = value;
                    }
                    writes.push({ ...values });
                    for (const listener of listeners) listener(changes, 'local');
                }
            },
            onChanged: {
                addListener(listener) {
                    listeners.push(listener);
                }
            }
        }
    };

    return {
        chrome,
        store,
        writes,
        get openedOptions() { return openedOptions; }
    };
}

function loadPopupDom(html = readSrc('popup/popup.html')) {
    const cleaned = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    return new JSDOM(cleaned, {
        url: 'https://popup.pandatube.test/popup/popup.html',
        pretendToBeVisual: true,
        runScripts: 'outside-only'
    });
}

async function bootPopup(initialSettings = {}, extras = {}) {
    const popup = require('../../src/popup/popup.js');
    const locale = extras.locale || 'en';
    const mock = createChromeMock(initialSettings, extras.messages || readLocale(locale));
    const dom = loadPopupDom(extras.html);
    const result = await popup.initPopup(dom.window.document, mock.chrome);
    return { popup, mock, dom, result, document: dom.window.document };
}

function checkbox(document, id) {
    return document.getElementById(id);
}

async function toggleCheckbox(document, id, checked) {
    const input = checkbox(document, id);
    input.checked = checked;
    input.dispatchEvent(new document.defaultView.Event('change', { bubbles: true }));
    await Promise.resolve();
    await Promise.resolve();
}

module.exports = {
    ROOT,
    SRC,
    readSrc,
    readLocale,
    createChromeMock,
    loadPopupDom,
    bootPopup,
    checkbox,
    toggleCheckbox
};

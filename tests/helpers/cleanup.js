const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

const SRC = path.join(__dirname, '../../src');

function readSrc(relativePath) {
    return fs.readFileSync(path.join(SRC, relativePath), 'utf8');
}

function createYtTweaks() {
    return {
        tweaks: [],
        sheet: { textContent: '' }
    };
}

function loadTweak(relativePath, extras = {}) {
    const ytTweaks = extras.ytTweaks || createYtTweaks();
    const context = {
        ytTweaks,
        document: extras.document,
        window: extras.window,
        MutationObserver: extras.MutationObserver || extras.window?.MutationObserver,
        CustomEvent: extras.CustomEvent || extras.window?.CustomEvent,
        URL,
        setTimeout,
        clearTimeout,
        console,
        pandaTubeKeywordMatch: extras.pandaTubeKeywordMatch
    };
    context.globalThis = context;
    vm.runInNewContext(readSrc(relativePath), context);
    return ytTweaks;
}

function applyTweak(relativePath, settings, extras = {}) {
    const ytTweaks = loadTweak(relativePath, extras);
    ytTweaks.tweaks[0](settings);
    return ytTweaks;
}

function createDom(html = '<!DOCTYPE html><html><body></body></html>') {
    const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'https://www.youtube.com/' });
    return {
        dom,
        window: dom.window,
        document: dom.window.document,
        MutationObserver: dom.window.MutationObserver
    };
}

function waitForScan() {
    return new Promise(resolve => setTimeout(resolve, 80));
}

module.exports = {
    SRC,
    readSrc,
    createYtTweaks,
    loadTweak,
    applyTweak,
    createDom,
    waitForScan
};

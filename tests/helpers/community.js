const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

const SRC = path.join(__dirname, '../../src');

function readSrc(relativePath) {
    return fs.readFileSync(path.join(SRC, relativePath), 'utf8');
}

function createYtTweaks(fetchImpl) {
    const fetchCalls = [];
    return {
        fetchCalls,
        ytTweaks: {
            tweaks: [],
            sheet: { textContent: '' },
            getMessage: async function () { return 'Skipped'; },
            fetchCommunityApi: async function (url) {
                fetchCalls.push(url);
                if (fetchImpl) return fetchImpl(url);
                return [];
            },
            getWatchVideoId: function () { return 'dQw4w9WgXcQ'; }
        }
    };
}

function createDom(html, url) {
    return new JSDOM(html || '<!doctype html><html><body></body></html>', {
        url: url || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        runScripts: 'outside-only'
    });
}

function loadCommunityTweaks(dom, extras) {
    const context = extras.context;
    context.TextEncoder = TextEncoder;
    context.MutationObserver = extras.MutationObserver || dom.window.MutationObserver;
    Object.defineProperty(context, 'crypto', { configurable: true, value: global.crypto });

    for (const file of extras.files || ['tweaks/sponsorblock.js', 'tweaks/return-youtube-dislike.js']) {
        vm.runInContext(readSrc(file), context);
    }
    return context;
}

function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

module.exports = {
    SRC,
    readSrc,
    createYtTweaks,
    createDom,
    loadCommunityTweaks,
    wait
};

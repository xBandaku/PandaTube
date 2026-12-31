const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = path.join(__dirname, '../../src');

function readSrc(relativePath) {
    return fs.readFileSync(path.join(SRC, relativePath), 'utf8');
}

function createSheetTweaks() {
    return {
        tweaks: [],
        sheet: { textContent: '' },
        hideStreamedVideos() {}
    };
}

function loadCssTweak(fileName, settings) {
    const ytTweaks = createSheetTweaks();
    const context = {
        ytTweaks,
        document: {
            documentElement: { lang: 'en' },
            addEventListener() {},
            removeEventListener() {},
            querySelector() { return null; }
        },
        location: { pathname: '/', search: '', href: 'https://www.youtube.com/' },
        URL,
        console
    };
    vm.runInNewContext(readSrc(`tweaks/${fileName}`), context);
    for (const tweak of ytTweaks.tweaks) tweak(settings || {});
    return ytTweaks;
}

function loadWatchProgress(extras = {}) {
    const listeners = new Map();
    const saved = [];
    const location = extras.location || {
        pathname: '/watch',
        search: '?v=resumeVid01',
        href: 'https://www.youtube.com/watch?v=resumeVid01'
    };
    const video = extras.video || {
        currentTime: extras.currentTime ?? 0,
        duration: extras.duration ?? 600,
        paused: true
    };
    const player = extras.player || {
        className: extras.adShowing ? 'ad-showing' : 'playing-mode',
        classList: {
            contains(name) {
                return String(player.className).includes(name);
            }
        },
        querySelector() { return video; },
        seekTo(time) {
            player.seekedTo = time;
            video.currentTime = time;
        }
    };

    const document = {
        querySelector(selector) {
            if (String(selector).includes('video')) return video;
            return null;
        },
        getElementById(id) {
            return id === 'movie_player' ? player : null;
        },
        addEventListener(type, listener) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(listener);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        },
        dispatchEvent(event) {
            if (event?.type === 'yttwSaveSetting') saved.push(event.detail);
            const list = listeners.get(event?.type);
            if (list) for (const listener of list) listener(event);
            return true;
        }
    };

    const ytTweaks = { tweaks: [] };
    const context = {
        ytTweaks,
        document,
        window: {},
        location,
        URL,
        URLSearchParams,
        CustomEvent: global.CustomEvent,
        queueMicrotask,
        Date,
        console
    };

    vm.runInNewContext(readSrc('tweaks/watch-progress.js'), context);

    return {
        ytTweaks,
        document,
        location,
        player,
        video,
        listeners,
        saved,
        helpers: ytTweaks.watchProgressHelpers,
        init(settings) {
            for (const tweak of ytTweaks.tweaks) tweak(settings);
        },
        emit(type, extra = {}) {
            const event = { type, target: extra.target === undefined ? video : extra.target, ...extra };
            for (const listener of listeners.get(type) || []) listener(event);
        },
        lastHistory() {
            return saved.at(-1)?.watchProgressHistory;
        }
    };
}

module.exports = {
    readSrc,
    loadCssTweak,
    loadWatchProgress
};

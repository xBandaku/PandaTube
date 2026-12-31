const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadFullscreenTweaks(fileNames = ['player.js'], extras = {}) {
    const listeners = new Map();
    const location = extras.location || { pathname: '/watch', search: '?v=first' };
    const video = extras.video || { paused: extras.paused ?? false };
    let calls = 0;
    let reject = extras.reject ?? false;
    let hasPlayer = extras.hasPlayer !== false;
    let theaterEvents = 0;

    const player = extras.player || {
        querySelector: () => video,
        contains: target => target === video || target === player,
        classList: {
            contains: name => extras.playerFullscreen === true && name === 'ytp-fullscreen'
        },
        async requestFullscreen() {
            calls++;
            if (reject) throw Error('User activation required');
            document.fullscreenElement = player;
            await emit('fullscreenchange');
        }
    };

    const flexy = extras.flexy || {
        dispatch(event) {
            this.lastEvent = event;
            theaterEvents++;
            extras.onTheater?.(event);
        }
    };

    const document = extras.document || {
        hidden: extras.hidden ?? false,
        fullscreenElement: extras.fullscreenElement || null,
        webkitFullscreenElement: extras.webkitFullscreenElement || null,
        mozFullScreenElement: extras.mozFullScreenElement || null,
        querySelector(selector) {
            if (selector.includes('ytd-watch-flexy[fullscreen]')) return extras.watchFullscreen ? {} : null;
            if (selector.includes('ytd-watch-flexy[theater]')) return extras.theater ? flexy : null;
            if (selector.includes('ytd-watch-flexy')) return flexy;
            return null;
        },
        querySelectorAll: () => extras.videos || [video],
        getElementById: id => {
            if (id === 'movie_player') return hasPlayer ? player : null;
            return extras.elements?.[id] || null;
        },
        addEventListener(type, listener) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(listener);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        },
        dispatchEvent(event) {
            const list = listeners.get(event?.type);
            if (list) for (const listener of list) listener(event);
            return true;
        }
    };

    async function emit(type, extra = {}) {
        const event = { type, target: extra.target === undefined ? video : extra.target, ...extra };
        await Promise.all([...listeners.get(type) || []].map(listener => listener(event)));
        return event;
    }

    const window = extras.window || {};
    window.top = extras.top === false ? {} : window;

    const ytTweaks = { tweaks: [] };
    const context = {
        ytTweaks,
        document,
        window,
        location,
        URLSearchParams,
        CustomEvent: global.CustomEvent,
        queueMicrotask,
        setTimeout,
        clearTimeout,
        console
    };

    for (const fileName of fileNames) {
        const source = fs.readFileSync(path.join(__dirname, '../../src/tweaks', fileName), 'utf8');
        vm.runInNewContext(source, context);
    }

    return {
        ytTweaks,
        document,
        window,
        location,
        player,
        video,
        listeners,
        flexy,
        extras,
        get calls() { return calls; },
        get theaterEvents() { return theaterEvents; },
        allow() { reject = false; },
        showPlayer() { hasPlayer = true; },
        init(settings) {
            for (const tweak of ytTweaks.tweaks) tweak(settings);
        },
        emit
    };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

module.exports = { loadFullscreenTweaks, flush };

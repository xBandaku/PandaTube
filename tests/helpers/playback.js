const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadTweaks(fileNames, extras = {}) {
    const listeners = new Map();
    const saved = [];
    const location = extras.location || { pathname: '/watch', search: '?v=first' };
    const video = extras.video || { playbackRate: 1 };
    const player = extras.player || {
        className: 'unstarted-mode',
        classList: { contains: name => String(player.className).includes(name) },
        querySelector: () => video,
        setPlaybackRate(speed) { this.playbackRate = speed; video.playbackRate = speed; },
        getPlaybackRate() { return video.playbackRate; },
        getAvailableQualityLevels() { return extras.qualities || ['hd1080', 'hd720', 'large', 'auto']; },
        setPlaybackQualityRange(quality) { this.quality = quality; },
        getPlayerResponse() {
            if (extras.playerResponse) return extras.playerResponse;
            return { playerConfig: { audioConfig: { loudnessDb: extras.loudnessDb ?? -8 } } };
        }
    };

    const document = extras.document || {
        fullscreenElement: extras.fullscreenElement || null,
        webkitFullscreenElement: null,
        mozFullScreenElement: null,
        hidden: false,
        querySelector(selector) {
            if (selector.includes('ytd-watch-flexy[fullscreen]')) return extras.watchFullscreen ? {} : null;
            if (selector.includes('ytd-watch-flexy[theater]')) return extras.theater ? { dispatch() {} } : extras.flexy || null;
            if (selector.includes('ytd-watch-flexy')) return extras.flexy || { dispatch(event) { this.lastEvent = event; extras.onTheater?.(event); } };
            if (selector.includes('ytd-channel-name')) return extras.channelEl || { textContent: extras.channel || 'Test Channel' };
            return null;
        },
        querySelectorAll: () => extras.videos || [video],
        getElementById: id => id === 'movie_player' ? (extras.hasPlayer === false ? null : player) : null,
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

    const window = extras.window || {};
    window.top = window;
    window.AudioContext = extras.AudioContext;
    window.webkitAudioContext = extras.AudioContext;

    const navigator = extras.navigator || {
        mediaSession: { metadata: { artist: extras.channel || 'Test Channel' } }
    };

    const ytTweaks = { tweaks: [] };
    const context = {
        ytTweaks,
        document,
        window,
        location,
        navigator,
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
        saved,
        extras,
        init(settings) {
            for (const tweak of ytTweaks.tweaks) tweak(settings);
        },
        emit(type, extra = {}) {
            const event = { type, target: extra.target === undefined ? video : extra.target, ...extra };
            for (const listener of listeners.get(type) || []) listener(event);
        }
    };
}

module.exports = { loadTweaks };

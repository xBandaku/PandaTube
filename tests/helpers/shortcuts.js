const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const core = require('../../src/shortcuts-core.js');

const SRC = path.join(__dirname, '../../src');

function readSrc(relativePath) {
    return fs.readFileSync(path.join(SRC, relativePath), 'utf8');
}

function createDom(html, url) {
    return new JSDOM(html || `<!doctype html><html><body>
      <div id="movie_player" class="html5-video-player">
        <video class="html5-main-video"></video>
        <button class="ytp-size-button"></button>
      </div>
      <ytd-watch-flexy></ytd-watch-flexy>
    </body></html>`, {
        url: url || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        pretendToBeVisual: true,
        runScripts: 'outside-only'
    });
}

function loadShortcutRuntime(extras = {}) {
    const dom = extras.dom || createDom(extras.html, extras.url);
    const context = dom.getInternalVMContext();
    context.chrome = extras.chrome;
    vm.runInContext(readSrc('main.js'), context);
    vm.runInContext(readSrc('shortcuts-core.js'), context);
    vm.runInContext(readSrc('tweaks/keyboard-shortcuts.js'), context);

    if (extras.withSponsorBlock) {
        context.TextEncoder = TextEncoder;
        Object.defineProperty(context, 'crypto', { configurable: true, value: global.crypto });
        context.ytTweaks.getMessage = async function () { return 'Skipped'; };
        vm.runInContext(readSrc('tweaks/community.js'), context);
        context.ytTweaks.fetchCommunityApi = extras.fetchCommunityApi || (async function () { return []; });
        context.ytTweaks.getWatchVideoId = function () { return 'dQw4w9WgXcQ'; };
        vm.runInContext(readSrc('tweaks/sponsorblock.js'), context);
    }

    if (extras.withVolumeLeveling) {
        vm.runInContext(readSrc('tweaks/volume-leveling.js'), context);
    }

    const video = extras.video || dom.window.document.querySelector('video');
    if (video && video.playbackRate == null) video.playbackRate = 1;

    const player = dom.window.document.getElementById('movie_player');
    if (player && !player.setPlaybackRate) {
        player.setPlaybackRate = function (rate) {
            this.playbackRate = rate;
            if (video) video.playbackRate = rate;
        };
    }

    return {
        dom,
        window: dom.window,
        document: dom.window.document,
        context,
        ytTweaks: context.ytTweaks,
        video,
        player,
        init(settings) {
            for (const tweak of context.ytTweaks.tweaks) tweak(settings);
        },
        press(codes, extrasEvent = {}) {
            const list = Array.isArray(codes) ? codes : [codes];
            for (const code of list) {
                const event = new dom.window.KeyboardEvent('keydown', {
                    code,
                    key: extrasEvent.key || code,
                    bubbles: true,
                    cancelable: true,
                    altKey: extrasEvent.altKey || list.includes('AltLeft') || list.includes('AltRight'),
                    ctrlKey: extrasEvent.ctrlKey || list.includes('ControlLeft') || list.includes('ControlRight'),
                    shiftKey: extrasEvent.shiftKey || list.includes('ShiftLeft') || list.includes('ShiftRight'),
                    metaKey: extrasEvent.metaKey || list.includes('MetaLeft') || list.includes('MetaRight'),
                    ...extrasEvent
                });
                (extrasEvent.target || dom.window).dispatchEvent(event);
            }
        }
    };
}

function dispatchChord(runtime, codes, target) {
    const list = Array.isArray(codes) ? codes : String(codes).split('+');
    const eventTarget = target || runtime.window;
    for (const code of list) {
        const event = new runtime.window.KeyboardEvent('keydown', {
            code,
            bubbles: true,
            cancelable: true,
            altKey: list.some(item => item.startsWith('Alt')),
            ctrlKey: list.some(item => item.startsWith('Control')),
            shiftKey: list.some(item => item.startsWith('Shift')),
            metaKey: list.some(item => item.startsWith('Meta'))
        });
        eventTarget.dispatchEvent(event);
    }
    for (const code of [...list].reverse()) {
        eventTarget.dispatchEvent(new runtime.window.KeyboardEvent('keyup', {
            code,
            bubbles: true
        }));
    }
}

module.exports = {
    SRC,
    core,
    readSrc,
    createDom,
    loadShortcutRuntime,
    dispatchChord
};

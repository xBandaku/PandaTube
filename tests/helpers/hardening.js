const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const { readSrc, createYtTweaks, wait } = require('./community');

const SRC = path.join(__dirname, '../../src');

function createDom(html, url) {
    return new JSDOM(html || '<!doctype html><html><body></body></html>', {
        url: url || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        runScripts: 'outside-only'
    });
}

function installMediaElement(window, video) {
    let currentTime = 0;
    let muted = false;
    const duration = 180;

    Object.defineProperty(video, 'duration', {
        configurable: true,
        get() { return duration; }
    });
    Object.defineProperty(video, 'paused', {
        configurable: true,
        get() { return false; }
    });
    Object.defineProperty(video, 'muted', {
        configurable: true,
        get() { return muted; },
        set(value) { muted = !!value; }
    });
    Object.defineProperty(video, 'currentTime', {
        configurable: true,
        get() { return currentTime; },
        set(value) {
            const next = Number(value);
            if (!Number.isFinite(next) || next == currentTime) return;
            video.dispatchEvent(new window.Event('seeking'));
            currentTime = next;
            video.dispatchEvent(new window.Event('seeked'));
        }
    });

    const seeks = [];
    const descriptor = Object.getOwnPropertyDescriptor(video, 'currentTime');
    Object.defineProperty(video, 'currentTime', {
        configurable: true,
        get() { return descriptor.get.call(video); },
        set(value) {
            seeks.push(Number(value));
            descriptor.set.call(video, value);
        }
    });

    return {
        video,
        seeks,
        get currentTime() { return currentTime; },
        get muted() { return muted; },
        setMuted(value) { muted = !!value; },
        seekTo(time) {
            video.currentTime = time;
        },
        async playUntil(target, step) {
            const delta = step || 0.25;
            while (currentTime + 1e-6 < target) {
                currentTime = Math.min(target, Math.round((currentTime + delta) * 1000) / 1000);
                video.dispatchEvent(new window.Event('timeupdate'));
                await Promise.resolve();
            }
        }
    };
}

function watchPageHtml() {
    return `<!doctype html><html><body>
      <div class="html5-video-player">
        <video class="html5-main-video"></video>
        <div class="ytp-progress-bar" aria-valuemax="180"></div>
      </div>
    </body></html>`;
}

function sponsorPayload(segments) {
    return [{
        videoID: 'dQw4w9WgXcQ',
        segments: segments
    }];
}

async function startSponsorBlock(options) {
    const settings = options.settings || { sponsorBlock: true };
    const segments = options.segments || [
        { segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'skip-1' }
    ];
    const dom = createDom(watchPageHtml());
    const video = dom.window.document.querySelector('video');
    const media = installMediaElement(dom.window, video);
    const setup = createYtTweaks(function () {
        return sponsorPayload(segments);
    });
    const context = dom.getInternalVMContext();
    context.ytTweaks = setup.ytTweaks;
    context.TextEncoder = TextEncoder;
    context.MutationObserver = dom.window.MutationObserver;
    Object.defineProperty(context, 'crypto', { configurable: true, value: global.crypto });
    vm.runInContext(readSrc('tweaks/sponsorblock.js'), context);
    for (const tweak of context.ytTweaks.tweaks) tweak(settings);
    await wait(80);
    return { dom, media, fetchCalls: setup.fetchCalls, context };
}

function requestCommunity(api, id, url) {
    return new Promise(function (resolve) {
        document.addEventListener('yttwCommunityResponse', function handler(e) {
            const payload = JSON.parse(e.detail);
            if (payload.id != id) return;
            document.removeEventListener('yttwCommunityResponse', handler);
            resolve(payload);
        });
        api.handleCommunityRequest({
            detail: JSON.stringify({ id: id, url: url })
        });
    });
}

function createSessionStorage() {
    const store = Object.create(null);
    return {
        store,
        area: {
            async get(key) {
                if (typeof key == 'string') return { [key]: store[key] };
                return Object.assign({}, store);
            },
            async set(values) {
                Object.assign(store, values);
            },
            async remove(key) {
                delete store[key];
            }
        }
    };
}

function jsonResponse(status, body, headers) {
    return {
        ok: status >= 200 && status < 300,
        status: status,
        headers: {
            get(name) {
                if (!headers) return null;
                return headers[name] || headers[String(name).toLowerCase()] || null;
            }
        },
        text: async function () {
            return body == null ? '' : JSON.stringify(body);
        }
    };
}

function readOptionsSrc(relativePath) {
    return fs.readFileSync(path.join(SRC, relativePath), 'utf8');
}

module.exports = {
    SRC,
    createDom,
    installMediaElement,
    watchPageHtml,
    sponsorPayload,
    startSponsorBlock,
    requestCommunity,
    createSessionStorage,
    jsonResponse,
    readOptionsSrc,
    wait
};

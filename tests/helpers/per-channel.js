const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const { loadTweaks } = require('./playback');

const root = path.join(__dirname, '../..');

function read(rel) {
    return fs.readFileSync(path.join(root, rel), 'utf8');
}

function createAudioContext() {
    const destination = { id: 'destination' };
    return class FakeAudioContext {
        constructor() {
            this.destination = destination;
            this.state = 'running';
        }
        createMediaElementSource(video) {
            video.mediaSourceCreateCount = (video.mediaSourceCreateCount || 0) + 1;
            if (video.mediaSourceCreateCount > 1) throw new Error('duplicate media source');
            return {
                connections: [],
                connect(node) { this.connections.push(node); },
                disconnect() { this.connections = []; }
            };
        }
        createGain() {
            return {
                gain: { value: 1 },
                connections: [],
                connect(node) { this.connections.push(node); this.output = node; },
                disconnect() { this.connections = []; this.output = undefined; }
            };
        }
        resume() { this.state = 'running'; }
    };
}

function loadPerChannelTweaks(fileNames, extras = {}) {
    const html = extras.html || `<!doctype html>
      <html>
        <head></head>
        <body>
          <ytd-watch-metadata>
            <ytd-channel-name><a>${extras.channel || 'Panda Channel'}</a></ytd-channel-name>
          </ytd-watch-metadata>
          <div id="movie_player" class="unstarted-mode">
            <video class="html5-main-video"></video>
            <div class="ytp-right-controls">
              <button class="ytp-button yttw-channel-speed" title="Set channel speed" aria-label="Set channel speed"></button>
            </div>
          </div>
        </body>
      </html>`;

    const dom = new JSDOM(html, {
        url: extras.url || 'https://www.youtube.com/watch?v=first',
        pretendToBeVisual: true,
        runScripts: 'outside-only'
    });

    const { window } = dom;
    const { document } = window;
    const player = document.getElementById('movie_player');
    const video = player.querySelector('video');
    const saved = [];
    const qualities = extras.qualities || ['hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'auto'];

    player.getAvailableQualityLevels = () => qualities;
    player.setPlaybackQualityRange = function (quality) { this.quality = quality; };
    player.getPlayerResponse = () => extras.playerResponse || {
        playerConfig: { audioConfig: { loudnessDb: extras.loudnessDb ?? -8 } }
    };
    player.setPlaybackRate = function (speed) { this.playbackRate = speed; video.playbackRate = speed; };
    player.getPlaybackRate = () => video.playbackRate;
    player.classList.contains = name => String(player.className).includes(name);

    window.AudioContext = extras.AudioContext || createAudioContext();
    window.webkitAudioContext = window.AudioContext;
    window.navigator.mediaSession = {
        metadata: { artist: extras.channel || 'Panda Channel' }
    };

    document.addEventListener('yttwSaveSetting', event => {
        saved.push(event.detail);
    });

    const ytTweaks = {
        tweaks: [],
        getMessage(key) {
            return Promise.resolve(extras.messages?.[key] || key);
        }
    };

    const context = dom.getInternalVMContext();
    context.ytTweaks = ytTweaks;
    context.queueMicrotask = queueMicrotask;

    for (const fileName of fileNames) {
        vm.runInContext(read(`src/tweaks/${fileName}`), context);
    }

    return {
        dom,
        window,
        document,
        ytTweaks,
        player,
        video,
        saved,
        helpers: ytTweaks.perChannelPlaybackHelpers,
        init(settings) {
            for (const tweak of ytTweaks.tweaks) tweak(settings);
        },
        emit(type, extra = {}) {
            const event = new window.Event(type, { bubbles: true });
            Object.assign(event, extra);
            (extra.target || document).dispatchEvent(event);
        }
    };
}

function loadPlaybackWithPerChannel(fileNames, extras = {}) {
    return loadTweaks(['per-channel-playback.js', ...fileNames], extras);
}

module.exports = {
    createAudioContext,
    loadPerChannelTweaks,
    loadPlaybackWithPerChannel,
    loadTweaks,
    read,
    root
};

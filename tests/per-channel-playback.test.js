const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPerChannelTweaks, loadPlaybackWithPerChannel, read } = require('./helpers/per-channel');

test('per-channel playback is off by default and does not change quality or leveling', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js',
        'volume-leveling.js'
    ]);
    s.init({});
    assert.equal(s.ytTweaks.perChannelPlayback, undefined);
    assert.equal(s.player.quality, undefined);
    assert.equal(s.video.levelingGainNode, undefined);
    assert.equal(s.document.querySelector('.yttw-per-channel-playback'), null);
});

test('falls back to global quality and leveling when a channel has no override', () => {
    const helpers = loadPlaybackWithPerChannel([]).ytTweaks.perChannelPlaybackHelpers;
    const settings = {
        perChannelPlayback: true,
        videoQuality: 'hd720',
        autoMaxQualityCap: 'hd1080',
        volumeLeveling: true,
        volumeLevelingTarget: -16,
        perChannelOverrides: {}
    };

    assert.deepEqual(JSON.parse(JSON.stringify(helpers.resolveQuality(settings, 'Panda Channel'))), {
        quality: 'hd720',
        channelQuality: '',
        cap: 'hd1080',
        channelCap: false,
        explicit: true
    });
    assert.deepEqual(JSON.parse(JSON.stringify(helpers.resolveLeveling(settings, 'Panda Channel'))), {
        enabled: true,
        target: -16,
        channelToggle: false,
        channelTarget: false
    });
});

test('uses a channel quality override and ignores unused global values for that channel', () => {
    const helpers = loadPlaybackWithPerChannel([]).ytTweaks.perChannelPlaybackHelpers;
    const resolved = helpers.resolveQuality({
        perChannelPlayback: true,
        videoQuality: 'hd720',
        autoMaxQualityCap: 'hd1080',
        perChannelOverrides: {
            'Panda Channel': { quality: 'hd1080', qualityCap: 'hd720' }
        }
    }, 'Panda Channel');

    assert.equal(resolved.quality, 'hd1080');
    assert.equal(resolved.channelQuality, 'hd1080');
    assert.equal(resolved.cap, 'hd720');
    assert.equal(resolved.explicit, true);
});

test('applies a channel quality override on the watch page', () => {
    const s = loadPerChannelTweaks(['per-channel-playback.js'], { channel: 'Panda Channel' });
    s.init({
        perChannelPlayback: true,
        perChannelOverrides: { 'Panda Channel': { quality: 'hd720' } }
    });
    assert.equal(s.player.quality, 'hd720');
});

test('shows a player control near the channel-speed button and can save edits', () => {
    const s = loadPerChannelTweaks(['per-channel-playback.js'], { channel: 'Panda Channel' });
    s.init({ perChannelPlayback: true, perChannelOverrides: {} });

    const button = s.document.querySelector('.yttw-per-channel-playback');
    const speedButton = s.document.querySelector('[aria-label="Set channel speed"]');
    assert.ok(button);
    assert.equal(speedButton.nextElementSibling, button);

    s.ytTweaks.perChannelPlayback.openPanel();
    const panel = s.document.querySelector('.yttw-per-channel-panel');
    assert.ok(panel);
    panel.querySelector('[data-override="quality"]').value = 'hd1080';
    panel.querySelector('[data-override="qualityCap"]').value = 'hd720';
    panel.querySelector('[data-override="volumeLeveling"]').value = 'on';
    panel.querySelector('[data-override="volumeLevelingTarget"]').value = '-18';
    panel.querySelector('[data-action="save"]').click();

    assert.deepEqual(JSON.parse(JSON.stringify(s.saved.at(-1).perChannelOverrides['Panda Channel'])), {
        quality: 'hd1080',
        qualityCap: 'hd720',
        volumeLeveling: true,
        volumeLevelingTarget: -18
    });
});

test('still inserts the player control when the channel-speed button is in the overflow menu', () => {
    const s = loadPerChannelTweaks(['per-channel-playback.js'], {
        html: `<!doctype html>
          <html><body>
            <ytd-channel-name><a>Panda Channel</a></ytd-channel-name>
            <div id="movie_player" class="unstarted-mode">
              <video class="html5-main-video"></video>
              <div class="ytp-right-controls">
                <div id="yttw-overflow-menu">
                  <button class="ytp-button yttw-channel-speed" title="Set channel speed"></button>
                  <button class="ytp-button" title="Another hidden control"></button>
                </div>
              </div>
            </div>
          </body></html>`
    });
    s.init({ perChannelPlayback: true });
    const button = s.document.querySelector('.yttw-per-channel-playback');
    const controls = s.document.querySelector('.ytp-right-controls');
    assert.ok(button);
    assert.equal(button.parentElement, controls);
});

test('does not save an applied global or channel default as a new preference', async () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js',
        'volume-leveling.js'
    ], { channel: 'Panda Channel' });

    s.init({
        perChannelPlayback: true,
        autoMaxQuality: true,
        volumeLeveling: true,
        perChannelOverrides: { 'Panda Channel': { quality: 'hd720' } }
    });

    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(s.player.quality, 'hd720');
    assert.equal(s.saved.length, 0);
});

test('turning the option off removes the player control', () => {
    const s = loadPerChannelTweaks(['per-channel-playback.js']);
    s.init({ perChannelPlayback: true });
    assert.ok(s.document.querySelector('.yttw-per-channel-playback'));
    s.ytTweaks.perChannelPlayback.storageChanged();
    s.init({ perChannelPlayback: false });
    assert.equal(s.ytTweaks.perChannelPlayback, undefined);
    assert.equal(s.document.querySelector('.yttw-per-channel-playback'), null);
});

test('manifest loads the per-channel playback script before quality and leveling', () => {
    const scripts = JSON.parse(read('src/manifest.json')).content_scripts[0].js;
    const perChannel = scripts.indexOf('tweaks/per-channel-playback.js');
    assert.ok(perChannel > scripts.indexOf('tweaks/channel-playback-speed.js'));
    assert.ok(perChannel < scripts.indexOf('tweaks/auto-max-quality.js'));
    assert.ok(perChannel < scripts.indexOf('tweaks/volume-leveling.js'));
});

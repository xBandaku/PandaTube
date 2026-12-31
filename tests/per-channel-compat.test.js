const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTweaks } = require('./helpers/playback');
const { loadPerChannelTweaks } = require('./helpers/per-channel');

test('existing saved per-channel speeds still restore after the new feature lands', () => {
    const s = loadTweaks(['channel-playback-speed.js'], { channel: 'Panda Channel' });
    s.init({
        rememberChannelSpeed: true,
        rememberChannelSpeedDefault: 1,
        perChannelSpeeds: { 'Panda Channel': 1.75 }
    });
    assert.equal(s.video.playbackRate, 1.75);
});

test('remembered channel speeds keep working while per-channel playback is enabled', () => {
    const s = loadPerChannelTweaks([
        'channel-playback-speed.js',
        'per-channel-playback.js'
    ], { channel: 'Panda Channel' });

    s.init({
        rememberChannelSpeed: true,
        rememberChannelSpeedDefault: 1,
        perChannelSpeeds: { 'Panda Channel': 1.25 },
        perChannelPlayback: true,
        perChannelOverrides: { 'Panda Channel': { quality: 'hd720' } }
    });

    assert.equal(s.video.playbackRate, 1.25);
    assert.equal(s.player.quality, 'hd720');
    assert.equal(s.saved.length, 0);
});

test('per-channel playback does not rewrite the perChannelSpeeds key', () => {
    const s = loadPerChannelTweaks(['per-channel-playback.js'], { channel: 'Panda Channel' });
    s.init({
        perChannelPlayback: true,
        perChannelSpeeds: { 'Panda Channel': 1.5 },
        perChannelOverrides: {}
    });

    s.ytTweaks.perChannelPlayback.setOverride('Panda Channel', { quality: 'hd1080' });
    assert.equal(s.saved.at(-1).perChannelSpeeds, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(s.saved.at(-1).perChannelOverrides)), { 'Panda Channel': { quality: 'hd1080' } });
});

test('feature stays idle when only legacy speed settings are present', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js',
        'volume-leveling.js'
    ]);
    s.init({
        rememberChannelSpeed: true,
        perChannelSpeeds: { 'Panda Channel': 2 }
    });
    assert.equal(s.ytTweaks.perChannelPlayback, undefined);
    assert.equal(s.player.quality, undefined);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPerChannelTweaks, read } = require('./helpers/per-channel');

test('channel quality cap limits auto max quality for that channel', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js'
    ], {
        channel: 'Panda Channel',
        qualities: ['hd2160', 'hd1440', 'hd1080', 'hd720', 'auto']
    });

    s.init({
        perChannelPlayback: true,
        autoMaxQuality: true,
        autoMaxQualityCap: 'hd2160',
        perChannelOverrides: { 'Panda Channel': { qualityCap: 'hd1080' } }
    });

    assert.equal(s.player.quality, 'hd1080');
});

test('channel quality cap can apply when global auto max quality is off', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js'
    ], {
        channel: 'Panda Channel',
        qualities: ['hd2160', 'hd1080', 'hd720', 'auto']
    });

    s.init({
        perChannelPlayback: true,
        autoMaxQuality: false,
        perChannelOverrides: { 'Panda Channel': { qualityCap: 'hd720' } }
    });

    assert.equal(s.player.quality, 'hd720');
});

test('explicit channel quality beats auto max quality', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js'
    ], {
        channel: 'Panda Channel',
        qualities: ['hd2160', 'hd1080', 'hd720', 'auto']
    });

    s.init({
        perChannelPlayback: true,
        autoMaxQuality: true,
        perChannelOverrides: { 'Panda Channel': { quality: 'hd720', qualityCap: 'hd2160' } }
    });

    assert.equal(s.player.quality, 'hd720');
});

test('explicit global default quality still beats auto max quality', () => {
    const playerSource = read('src/tweaks/player.js');
    assert.match(playerSource, /if \(settings\.videoQuality\) \{/);
    assert.doesNotMatch(playerSource, /settings\.videoQuality && !settings\.autoMaxQuality/);

    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js'
    ], {
        channel: 'Panda Channel',
        qualities: ['hd2160', 'hd1080', 'hd720', 'auto']
    });

    s.init({
        perChannelPlayback: true,
        autoMaxQuality: true,
        videoQuality: 'hd720',
        perChannelOverrides: { 'Panda Channel': { qualityCap: 'hd2160' } }
    });

    assert.equal(s.ytTweaks.autoMaxQuality, undefined);
    assert.equal(s.player.quality, undefined);
});

test('channels without a quality override keep the global auto max cap', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'auto-max-quality.js'
    ], {
        channel: 'Other Channel',
        qualities: ['hd2160', 'hd1440', 'hd1080', 'auto']
    });

    s.init({
        perChannelPlayback: true,
        autoMaxQuality: true,
        autoMaxQualityCap: 'hd1080',
        perChannelOverrides: { 'Panda Channel': { qualityCap: 'hd720' } }
    });

    assert.equal(s.player.quality, 'hd1080');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { createAudioContext, loadPerChannelTweaks } = require('./helpers/per-channel');

test('channel override can turn volume leveling on when the global option is off', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'volume-leveling.js'
    ], {
        channel: 'Panda Channel',
        AudioContext: createAudioContext(),
        loudnessDb: -8
    });

    s.init({
        perChannelPlayback: true,
        volumeLeveling: false,
        perChannelOverrides: { 'Panda Channel': { volumeLeveling: true, volumeLevelingTarget: -14 } }
    });

    const expected = s.ytTweaks.volumeLevelingHelpers.computeGain(-8, -14);
    assert.equal(s.ytTweaks.volumeLeveling.lastGain, expected);
    assert.equal(s.video.levelingGainNode.gain.value, expected);
});

test('channel override can turn volume leveling off when the global option is on', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'volume-leveling.js'
    ], {
        channel: 'Panda Channel',
        AudioContext: createAudioContext(),
        loudnessDb: -8
    });

    s.init({
        perChannelPlayback: true,
        volumeLeveling: true,
        perChannelOverrides: { 'Panda Channel': { volumeLeveling: false } }
    });

    assert.equal(s.ytTweaks.volumeLeveling.lastGain, 1);
});

test('channel target loudness overrides the global target', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'volume-leveling.js'
    ], {
        channel: 'Panda Channel',
        AudioContext: createAudioContext(),
        loudnessDb: -8
    });

    s.init({
        perChannelPlayback: true,
        volumeLeveling: true,
        volumeLevelingTarget: -14,
        perChannelOverrides: { 'Panda Channel': { volumeLevelingTarget: -20 } }
    });

    const expected = s.ytTweaks.volumeLevelingHelpers.computeGain(-8, -20);
    assert.equal(s.ytTweaks.volumeLeveling.lastGain, expected);
});

test('channels without a leveling override use the global target', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'volume-leveling.js'
    ], {
        channel: 'Other Channel',
        AudioContext: createAudioContext(),
        loudnessDb: -8
    });

    s.init({
        perChannelPlayback: true,
        volumeLeveling: true,
        volumeLevelingTarget: -16,
        perChannelOverrides: { 'Panda Channel': { volumeLevelingTarget: -20 } }
    });

    const expected = s.ytTweaks.volumeLevelingHelpers.computeGain(-8, -16);
    assert.equal(s.ytTweaks.volumeLeveling.lastGain, expected);
});

test('applied leveling gain is not saved as a channel preference', () => {
    const s = loadPerChannelTweaks([
        'per-channel-playback.js',
        'volume-leveling.js'
    ], {
        channel: 'Panda Channel',
        AudioContext: createAudioContext(),
        loudnessDb: -8
    });

    s.init({
        perChannelPlayback: true,
        volumeLeveling: true,
        perChannelOverrides: {}
    });

    assert.equal(s.saved.length, 0);
    assert.equal(s.ytTweaks.perChannelPlayback.overrides['Panda Channel'], undefined);
});

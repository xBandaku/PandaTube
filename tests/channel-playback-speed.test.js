const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTweaks } = require('./helpers/playback');

test('channel speed is off by default and does not change playback', () => {
    const s = loadTweaks(['channel-playback-speed.js']);
    s.init({});
    assert.equal(s.ytTweaks.rememberChannelSpeed, undefined);
    assert.equal(s.video.playbackRate, 1);
});

test('applies the global default speed on a watch page', async () => {
    const s = loadTweaks(['channel-playback-speed.js']);
    s.init({ rememberChannelSpeed: true, rememberChannelSpeedDefault: 1.25 });
    assert.equal(s.video.playbackRate, 1.25);
    assert.equal(s.ytTweaks.rememberChannelSpeed.defaultSpeed, 1.25);
});

test('restores a remembered speed for the current channel', () => {
    const s = loadTweaks(['channel-playback-speed.js'], { channel: 'Panda Channel' });
    s.init({
        rememberChannelSpeed: true,
        rememberChannelSpeedDefault: 1,
        perChannelSpeeds: { 'Panda Channel': 1.75 }
    });
    assert.equal(s.video.playbackRate, 1.75);
});

test('remembers a user-selected speed for the current channel', async () => {
    const s = loadTweaks(['channel-playback-speed.js'], { channel: 'Panda Channel' });
    s.init({ rememberChannelSpeed: true, rememberChannelSpeedDefault: 1 });
    await Promise.resolve();
    s.video.playbackRate = 2;
    s.player.playbackRate = 2;
    s.emit('ratechange');
    assert.equal(s.saved.at(-1).perChannelSpeeds['Panda Channel'], 2);
});

test('does not apply or remember speed during ads', async () => {
    const s = loadTweaks(['channel-playback-speed.js']);
    s.player.className = 'ad-showing';
    s.init({ rememberChannelSpeed: true, rememberChannelSpeedDefault: 1.5 });
    assert.equal(s.video.playbackRate, 1);
    await Promise.resolve();
    s.video.playbackRate = 2;
    s.emit('ratechange');
    assert.equal(s.saved.length, 0);
});

test('does not save an applied default speed as a channel preference', async () => {
    const s = loadTweaks(['channel-playback-speed.js'], { channel: 'Panda Channel' });
    s.init({ rememberChannelSpeed: true, rememberChannelSpeedDefault: 1.25 });
    assert.equal(s.video.playbackRate, 1.25);
    await new Promise(resolve => setTimeout(resolve, 0));
    s.emit('ratechange');
    assert.equal(s.saved.length, 0);
    assert.equal(s.ytTweaks.rememberChannelSpeed.speeds['Panda Channel'], undefined);
});

test('turning the option off removes listeners', () => {
    const s = loadTweaks(['channel-playback-speed.js']);
    s.init({ rememberChannelSpeed: true });
    s.ytTweaks.rememberChannelSpeed.storageChanged();
    s.init({ rememberChannelSpeed: false });
    assert.equal([...s.listeners.values()].reduce((sum, list) => sum + list.size, 0), 0);
});

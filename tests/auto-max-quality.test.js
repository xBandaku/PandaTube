const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTweaks } = require('./helpers/playback');

test('auto max quality is off by default', () => {
    const s = loadTweaks(['auto-max-quality.js'], { qualities: ['hd1080', 'hd720', 'auto'] });
    s.init({});
    assert.equal(s.ytTweaks.autoMaxQuality, undefined);
    assert.equal(s.player.quality, undefined);
});

test('selects the highest available quality', () => {
    const s = loadTweaks(['auto-max-quality.js'], { qualities: ['hd1440', 'hd1080', 'hd720', 'auto'] });
    s.init({ autoMaxQuality: true });
    assert.equal(s.player.quality, 'hd1440');
});

test('respects an optional quality cap such as 1080p', () => {
    const s = loadTweaks(['auto-max-quality.js'], { qualities: ['hd2160', 'hd1440', 'hd1080', 'hd720', 'auto'] });
    s.init({ autoMaxQuality: true, autoMaxQualityCap: 'hd1080' });
    assert.equal(s.player.quality, 'hd1080');
});

test('falls back to the next lower quality when the cap is unavailable', () => {
    const helpers = loadTweaks(['auto-max-quality.js']).ytTweaks.autoMaxQualityHelpers;
    assert.equal(helpers.pickMaxQuality(['hd720', 'large', 'auto'], 'hd1080'), 'hd720');
});

test('does not override an existing default video quality', () => {
    const s = loadTweaks(['auto-max-quality.js'], { qualities: ['hd2160', 'hd1080', 'auto'] });
    s.init({ autoMaxQuality: true, videoQuality: 'hd720' });
    assert.equal(s.ytTweaks.autoMaxQuality, undefined);
    assert.equal(s.player.quality, undefined);
});

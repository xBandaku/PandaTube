const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTweaks } = require('./helpers/playback');

test('auto theater mode stays inactive when the existing option is off', () => {
    let theaterEvents = 0;
    const s = loadTweaks(['auto-theater-mode.js'], { onTheater: () => { theaterEvents++; } });
    s.init({});
    assert.equal(s.ytTweaks.autoTheaterMode, undefined);
    assert.equal(theaterEvents, 0);
});

test('enables theater mode on a watch page', () => {
    let theaterEvents = 0;
    const s = loadTweaks(['auto-theater-mode.js'], { onTheater: () => { theaterEvents++; } });
    s.init({ autoTheaterMode: true });
    assert.equal(theaterEvents, 1);
});

test('does not enable theater mode when auto fullscreen is on', () => {
    let theaterEvents = 0;
    const s = loadTweaks(['auto-theater-mode.js'], { onTheater: () => { theaterEvents++; } });
    s.init({ autoTheaterMode: true, autoFullscreen: true });
    assert.equal(theaterEvents, 0);
});

test('does not fight an active fullscreen session', () => {
    let theaterEvents = 0;
    const s = loadTweaks(['auto-theater-mode.js'], {
        fullscreenElement: {},
        onTheater: () => { theaterEvents++; }
    });
    s.init({ autoTheaterMode: true });
    assert.equal(theaterEvents, 0);
});

test('does not enable theater mode outside watch pages', () => {
    let theaterEvents = 0;
    const s = loadTweaks(['auto-theater-mode.js'], {
        location: { pathname: '/results', search: '' },
        onTheater: () => { theaterEvents++; }
    });
    s.init({ autoTheaterMode: true });
    assert.equal(theaterEvents, 0);
});

test('fullscreen wins helper treats auto fullscreen as higher priority', () => {
    const helpers = loadTweaks(['auto-theater-mode.js']).ytTweaks.autoTheaterModeHelpers;
    assert.equal(helpers.shouldSkipTheater({ autoFullscreen: true }), true);
    assert.equal(helpers.shouldSkipTheater({ autoFullscreen: false }), false);
});

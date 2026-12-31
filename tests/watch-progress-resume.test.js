const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWatchProgress } = require('./helpers/watch-progress');

test('resume is off by default and does not seek or save', () => {
    const session = loadWatchProgress({
        currentTime: 0,
        duration: 600
    });
    session.init({
        watchProgressHistory: { resumeVid01: { t: 120, d: 600, u: 1 } }
    });
    assert.equal(session.ytTweaks.watchProgress, undefined);
    assert.equal(session.video.currentTime, 0);
    assert.equal(session.saved.length, 0);
});

test('restores a saved position when the same video is reopened', () => {
    const session = loadWatchProgress({ duration: 600, currentTime: 0 });
    session.init({
        resumeWatchProgress: true,
        watchProgressHistory: { resumeVid01: { t: 142, d: 600, u: 10 } }
    });
    assert.equal(session.video.currentTime, 142);
    assert.equal(session.player.seekedTo, 142);
});

test('does not restore videos shorter than the default 3 minute minimum', () => {
    const session = loadWatchProgress({ duration: 120, currentTime: 0 });
    session.init({
        resumeWatchProgress: true,
        watchProgressHistory: { resumeVid01: { t: 40, d: 120, u: 10 } }
    });
    assert.equal(session.video.currentTime, 0);
    session.video.currentTime = 40;
    session.emit('pause');
    assert.equal(session.saved.length, 0);
});

test('honors a custom minimum length', () => {
    const session = loadWatchProgress({ duration: 200, currentTime: 0 });
    session.init({
        resumeWatchProgress: true,
        resumeWatchProgressMinMinutes: 4,
        watchProgressHistory: { resumeVid01: { t: 50, d: 200, u: 10 } }
    });
    assert.equal(session.video.currentTime, 0);
});

test('clears the saved position in the last 5 percent of the video', () => {
    const session = loadWatchProgress({ duration: 600, currentTime: 0 });
    session.init({
        resumeWatchProgress: true,
        watchProgressHistory: { resumeVid01: { t: 200, d: 600, u: 10 } }
    });
    session.video.currentTime = 580;
    session.emit('pause');
    assert.equal(session.saved.length > 0, true);
    assert.equal(session.lastHistory().resumeVid01, undefined);
});

test('does not restore when the URL already has a t timestamp', () => {
    const session = loadWatchProgress({
        duration: 600,
        currentTime: 0,
        location: {
            pathname: '/watch',
            search: '?v=resumeVid01&t=30',
            href: 'https://www.youtube.com/watch?v=resumeVid01&t=30'
        }
    });
    session.init({
        resumeWatchProgress: true,
        watchProgressHistory: { resumeVid01: { t: 142, d: 600, u: 10 } }
    });
    assert.equal(session.video.currentTime, 0);
});

test('saves the current position while watching a long video', () => {
    const session = loadWatchProgress({ duration: 600, currentTime: 0 });
    session.init({ resumeWatchProgress: true });
    session.video.currentTime = 95;
    session.emit('pause');
    assert.equal(session.lastHistory().resumeVid01.t, 95);
    assert.equal(session.lastHistory().resumeVid01.d, 600);
});

test('caps stored entries at 500 and evicts the oldest', () => {
    const helpers = loadWatchProgress().helpers;
    const history = {};
    for (let i = 0; i < 500; i++) {
        history[`vid${i}`] = { t: 20, d: 600, u: i + 1 };
    }
    const next = helpers.upsertPosition(history, 'newest', 40, 600, 10_000, 500);
    assert.equal(Object.keys(next).length, 500);
    assert.equal(next.vid0, undefined);
    assert.equal(next.newest.t, 40);
    assert.equal(next.vid1.t, 20);
});

test('turning resume off removes listeners', () => {
    const session = loadWatchProgress({ duration: 600 });
    session.init({ resumeWatchProgress: true });
    assert.equal(typeof session.ytTweaks.watchProgress.storageChanged, 'function');
    session.ytTweaks.watchProgress.storageChanged();
    session.init({});
    assert.equal(session.ytTweaks.watchProgress, undefined);
});

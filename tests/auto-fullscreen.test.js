const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadFullscreenTweaks, flush } = require('./helpers/fullscreen');
const { parseBackup, serializeBackup } = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish.js');

const root = path.join(__dirname, '..');

function setup(options = {}) {
    const files = options.files || ['player.js'];
    const s = loadFullscreenTweaks(files, options);
    if (options.init !== false) {
        s.init({ autoFullscreen: options.enabled !== false, ...options.settings });
    }
    return s;
}

test('auto-fullscreen is off by default and does not register listeners', async () => {
    const html = fs.readFileSync(path.join(root, 'src/options/tabs/player.html'), 'utf8');
    assert.match(html, /id="autoFullscreen"/);
    assert.doesNotMatch(html, /id="autoFullscreen"[^>]*checked/);

    const s = setup({ enabled: false });
    await s.emit('playing');
    assert.equal(s.calls, 0);
    assert.equal(s.ytTweaks.autoFullscreen, undefined);
});

test('applies fullscreen on watch pages when enabled', async () => {
    const s = setup({ enabled: true });
    await flush();
    assert.equal(s.calls, 1);
    assert.equal(s.document.fullscreenElement, s.player);
    assert.equal(s.ytTweaks.autoFullscreen.entered, true);
});

test('does not apply fullscreen on watch pages when disabled', async () => {
    const s = setup({ enabled: false, settings: { autoTheaterMode: false } });
    await flush();
    await s.emit('playing');
    assert.equal(s.calls, 0);
    assert.equal(s.document.fullscreenElement, null);
});

test('enters fullscreen once and respects manual exit', async () => {
    const s = setup();
    await flush();
    assert.equal(s.calls, 1);
    s.document.fullscreenElement = null;
    await s.emit('fullscreenchange');
    await s.emit('playing');
    assert.equal(s.calls, 1);
    assert.equal(s.ytTweaks.autoFullscreen.entered, true);
});

test('a new watch video can enter fullscreen', async () => {
    const s = setup();
    await flush();
    s.document.fullscreenElement = null;
    s.location.search = '?v=second';
    await s.emit('yt-navigate-finish');
    assert.equal(s.calls, 2);
});

test('denied requests retry on real player interactions, not unrelated clicks', async () => {
    const s = setup({ reject: true });
    await flush();
    assert.equal(s.ytTweaks.autoFullscreen.entered, false);
    s.allow();
    await s.emit('click', { isTrusted: false });
    await s.emit('click', { isTrusted: true, target: {} });
    assert.equal(s.calls, 1);
    await s.emit('click', { isTrusted: true });
    assert.equal(s.calls, 2);
    assert.equal(s.ytTweaks.autoFullscreen.entered, true);
});

test('missing player is safe and playback can retry later', async () => {
    const s = setup({ hasPlayer: false });
    assert.equal(s.calls, 0);
    s.showPlayer();
    await s.emit('playing');
    assert.equal(s.calls, 1);
});

test('does not enter fullscreen on unrelated pages or for unrelated videos', async () => {
    const s = setup({ paused: true });
    s.video.paused = false;
    await s.emit('playing', { target: {} });
    assert.equal(s.calls, 0);
    s.location.pathname = '/shorts/abc';
    await s.emit('playing');
    assert.equal(s.calls, 0);
});

test('storage reload preserves manual exit and removing the setting cleans listeners', async () => {
    const s = setup();
    await flush();
    s.document.fullscreenElement = null;
    s.ytTweaks.autoFullscreen.storageChanged();
    s.init({ autoFullscreen: true });
    await s.emit('playing');
    assert.equal(s.calls, 1);
    s.ytTweaks.autoFullscreen.storageChanged();
    s.init({ autoFullscreen: false });
    assert.equal([...s.listeners.values()].reduce((sum, list) => sum + list.size, 0), 0);
    await s.emit('playing');
    assert.equal(s.calls, 1);
});

test('does not fullscreen a background tab', async () => {
    const s = setup({ hidden: true });
    await s.emit('playing');
    assert.equal(s.calls, 0);
});

test('coexists with auto theater and fullscreen wins', async () => {
    const both = setup({
        files: ['player.js', 'auto-theater-mode.js'],
        settings: { autoTheaterMode: true }
    });
    await flush();
    assert.equal(both.calls, 1);
    assert.equal(both.theaterEvents, 0);
    assert.equal(both.ytTweaks.autoTheaterModeHelpers.shouldSkipTheater({ autoFullscreen: true }), true);

    await both.emit('yt-navigate-finish', {
        target: {
            dispatch() { both.flexy.dispatch(); }
        }
    });
    assert.equal(both.theaterEvents, 0);

    const theaterOnly = setup({
        files: ['player.js', 'auto-theater-mode.js'],
        enabled: false,
        settings: { autoTheaterMode: true }
    });
    await flush();
    assert.equal(theaterOnly.calls, 0);
    assert.equal(theaterOnly.theaterEvents, 1);
});

test('player theater guard uses the autoFullscreen storage key', async () => {
    const helpers = loadFullscreenTweaks(['auto-theater-mode.js']).ytTweaks.autoTheaterModeHelpers;
    assert.equal(helpers.shouldSkipTheater({ autoFullscreen: true }), true);
    assert.equal(helpers.shouldSkipTheater({ autoFullscreen: false }), false);

    let playerTheater = 0;
    const guarded = setup({
        files: ['player.js'],
        settings: { autoTheaterMode: true, autoFullscreen: true }
    });
    await flush();
    await guarded.emit('yt-navigate-finish', {
        target: {
            dispatch() { playerTheater++; }
        }
    });
    assert.equal(playerTheater, 0);

    const unguarded = setup({
        files: ['player.js'],
        enabled: false,
        settings: { autoTheaterMode: true }
    });
    await unguarded.emit('yt-navigate-finish', {
        target: {
            dispatch() { playerTheater++; }
        }
    });
    assert.equal(playerTheater, 1);
});

test('auto-fullscreen is included in settings export and import', async () => {
    const catalog = await loadExtensionCatalog();
    assert.equal(catalog.autoFullscreen, 'boolean');
    assert.equal(catalog.autoTheaterMode, 'boolean');

    const original = {
        autoFullscreen: true,
        autoTheaterMode: true
    };
    const parsed = parseBackup(serializeBackup(original), catalog);
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.settings, original);
    assert.equal(parsed.ignoredKeys.includes('autoFullscreen'), false);

    const importedOff = parseBackup(serializeBackup({ autoFullscreen: false }), catalog);
    assert.equal(importedOff.ok, true);
    assert.equal(importedOff.settings.autoFullscreen, false);
});

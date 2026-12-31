const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { loadShortcutRuntime, dispatchChord, core } = require('./helpers/shortcuts');

describe('shortcut runtime', function () {
    it('does nothing while the feature is off', function () {
        const runtime = loadShortcutRuntime();
        runtime.video.playbackRate = 1;
        runtime.init({});
        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutSpeedUp);
        assert.equal(runtime.video.playbackRate, 1);
        assert.equal(runtime.ytTweaks.keyboardShortcuts, undefined);
    });

    it('changes, lowers, and resets speed with the default bindings', function () {
        const runtime = loadShortcutRuntime();
        runtime.video.playbackRate = 1;
        runtime.init({ enableKeyboardShortcuts: true });

        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutSpeedUp);
        assert.equal(runtime.video.playbackRate, 1.25);

        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutSpeedDown);
        assert.equal(runtime.video.playbackRate, 1);

        runtime.video.playbackRate = 1.75;
        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutSpeedReset);
        assert.equal(runtime.video.playbackRate, 1);
    });

    it('toggles theater mode and volume leveling', function () {
        const runtime = loadShortcutRuntime({ withVolumeLeveling: true });
        let theaterClicks = 0;
        runtime.document.querySelector('.ytp-size-button').addEventListener('click', function () {
            theaterClicks += 1;
        });

        const saved = [];
        runtime.document.addEventListener('yttwSaveSetting', function (event) {
            saved.push(event.detail);
        });

        runtime.init({ enableKeyboardShortcuts: true, volumeLeveling: false });
        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutToggleTheater);
        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutToggleVolumeLeveling);

        assert.equal(theaterClicks, 1);
        assert.equal(saved.length, 1);
        assert.equal(saved[0].volumeLeveling, true);
        assert.equal(typeof runtime.ytTweaks.volumeLeveling?.applyLeveling, 'function');

        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutToggleVolumeLeveling);
        assert.equal(saved.length, 2);
        assert.equal(saved[1].volumeLeveling, false);
        assert.equal(runtime.ytTweaks.volumeLeveling, undefined);
    });

    it('ignores shortcuts while typing in inputs, textareas, or contenteditable elements', function () {
        const runtime = loadShortcutRuntime({
            html: `<!doctype html><html><body>
              <div id="movie_player"><video class="html5-main-video"></video></div>
              <input id="search" />
              <textarea id="comment"></textarea>
              <div id="editable" contenteditable="true"></div>
            </body></html>`
        });
        runtime.video.playbackRate = 1;
        runtime.init({ enableKeyboardShortcuts: true });

        for (const selector of ['#search', '#comment', '#editable']) {
            const target = runtime.document.querySelector(selector);
            target.focus();
            dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutSpeedUp, target);
            assert.equal(runtime.video.playbackRate, 1, selector);
        }
    });

    it('does not register a disabled shortcut and leaves existing hotkeys in place', function () {
        const runtime = loadShortcutRuntime();
        runtime.ytTweaks.getHotkeys().KeyL = function () {};
        runtime.video.playbackRate = 1;
        runtime.init({
            enableKeyboardShortcuts: true,
            shortcutSpeedUp: '',
            likeUnlikeHotkey: 'KeyL'
        });

        dispatchChord(runtime, 'AltLeft+Equal');
        assert.equal(runtime.video.playbackRate, 1);
        assert.equal(typeof runtime.ytTweaks.getHotkeys().KeyL, 'function');
        assert.equal(runtime.ytTweaks.keyboardShortcuts.bindings.shortcutSpeedUp, '');
    });
});

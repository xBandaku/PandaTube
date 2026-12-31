const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { core } = require('./helpers/shortcuts');

describe('shortcut defaults and conflicts', function () {
    it('keeps the feature defaults off YouTube reserved keys', function () {
        assert.equal(core.defaultShortcutSettings().enableKeyboardShortcuts, false);
        for (const [id, binding] of Object.entries(core.DEFAULT_SHORTCUTS)) {
            assert.equal(typeof binding, 'string', id);
            assert.equal(core.youtubeConflict(binding), null, `${id} uses a YouTube key`);
            assert.match(binding, /^AltLeft\+/);
        }
    });

    it('detects YouTube built-in keys and PandaTube conflicts', function () {
        assert.equal(core.findConflict('KeyT').type, 'youtube');
        assert.equal(core.findConflict('ShiftLeft+Period').type, 'youtube');
        assert.equal(core.findConflict('Space').type, 'youtube');
        assert.equal(core.findConflict('AltLeft+Equal', { ignoreId: 'shortcutSpeedUp' }), null);

        const conflict = core.findConflict('AltLeft+KeyL', {
            ignoreId: 'shortcutSpeedUp',
            settings: { likeUnlikeHotkey: 'AltLeft+KeyL' }
        });
        assert.equal(conflict.type, 'pandatube');
        assert.equal(conflict.id, 'likeUnlikeHotkey');

        const listConflict = core.findConflict('AltLeft+Equal', {
            ignoreId: 'shortcutSpeedDown',
            settings: {
                shortcutSpeedUp: 'AltLeft+Equal',
                increaseSpeedHotkeys: { 'AltLeft+Equal': 0.05 }
            }
        });
        assert.equal(listConflict.type, 'pandatube');
    });

    it('treats empty stored bindings as disabled and missing keys as defaults', function () {
        assert.equal(core.resolveShortcutBinding({}, 'shortcutSpeedUp'), 'AltLeft+Equal');
        assert.equal(core.resolveShortcutBinding({ shortcutSpeedUp: '' }, 'shortcutSpeedUp'), '');
        assert.equal(core.resolveShortcutBinding({ shortcutSpeedUp: 'AltLeft+KeyU' }, 'shortcutSpeedUp'), 'AltLeft+KeyU');
    });

    it('ignores typing targets used by inputs, textareas, and contenteditable', function () {
        assert.equal(core.isTypingTarget({ tagName: 'INPUT' }), true);
        assert.equal(core.isTypingTarget({ tagName: 'TEXTAREA' }), true);
        assert.equal(core.isTypingTarget({ isContentEditable: true, tagName: 'DIV' }), true);
        assert.equal(core.isTypingTarget({ tagName: 'DIV' }), false);
    });
});

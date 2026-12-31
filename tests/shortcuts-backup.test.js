const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseBackup, serializeBackup } = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish.js');

const SHORTCUT_KEYS = {
    enableKeyboardShortcuts: 'boolean',
    shortcutSpeedUp: 'string',
    shortcutSpeedDown: 'string',
    shortcutSpeedReset: 'string',
    shortcutToggleTheater: 'string',
    shortcutSkipSponsorBlock: 'string',
    shortcutToggleVolumeLeveling: 'string'
};

describe('shortcut settings backup', function () {
    it('includes the new shortcut keys in the export and import catalog', async function () {
        const catalog = await loadExtensionCatalog();
        for (const [key, type] of Object.entries(SHORTCUT_KEYS)) {
            assert.equal(catalog[key], type, `missing catalog entry for ${key}`);
        }
        assert.equal(catalog.likeUnlikeHotkey, 'string');
        assert.equal(catalog.increaseSpeedHotkeys, 'list');
        assert.equal(catalog.resetSpeedHotkey, 'string');
    });

    it('exports and imports shortcut bindings without dropping existing hotkeys', async function () {
        const catalog = await loadExtensionCatalog();
        const original = {
            enableKeyboardShortcuts: true,
            shortcutSpeedUp: 'AltLeft+Equal',
            shortcutSpeedDown: '',
            shortcutToggleTheater: 'AltLeft+KeyT',
            likeUnlikeHotkey: 'KeyL',
            resetSpeedHotkey: 'KeyR'
        };

        const parsed = parseBackup(serializeBackup(original), catalog);
        assert.equal(parsed.ok, true);
        assert.deepEqual(parsed.settings, original);
        assert.deepEqual(parsed.ignoredKeys, []);
    });
});

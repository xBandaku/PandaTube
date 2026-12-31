const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readSrc } = require('./helpers/shortcuts');

const NEW_KEYS = [
    'keyboard_shortcuts',
    'enable_keyboard_shortcuts',
    'enable_keyboard_shortcuts_option_sub_label',
    'shortcut_capture_placeholder',
    'shortcut_conflict_youtube',
    'shortcut_conflict_pandatube',
    'reset_keyboard_shortcuts',
    'reset_to_defaults',
    'shortcut_speed_up',
    'shortcut_speed_down',
    'shortcut_speed_reset',
    'shortcut_toggle_theater',
    'shortcut_skip_sponsorblock',
    'shortcut_skip_sponsorblock_option_sub_label',
    'shortcut_toggle_volume_leveling',
    'shortcut_disable_speed_up',
    'shortcut_disable_speed_down',
    'shortcut_disable_speed_reset',
    'shortcut_disable_theater',
    'shortcut_disable_sponsorblock',
    'shortcut_disable_volume_leveling'
];

describe('shortcut options page', function () {
    it('adds a shortcuts tab with capture inputs, disable controls, and reset', function () {
        const optionsHtml = readSrc('options/options.html');
        const optionsJs = readSrc('options/options.js');
        const tab = readSrc('options/tabs/shortcuts.html');

        assert.equal(optionsHtml.includes('data-text="keyboard_shortcuts"'), true);
        assert.equal(optionsHtml.includes('id="shortcuts"'), true);
        assert.equal(optionsHtml.includes('shortcuts-core.js'), true);
        assert.equal(optionsJs.includes('options/tabs/shortcuts.html'), true);
        assert.equal(optionsJs.includes('initShortcutsPack'), true);

        assert.equal(tab.includes('id="enableKeyboardShortcuts"'), true);
        assert.equal(tab.includes('checked'), false);
        for (const id of [
            'shortcutSpeedUp',
            'shortcutSpeedDown',
            'shortcutSpeedReset',
            'shortcutToggleTheater',
            'shortcutSkipSponsorBlock',
            'shortcutToggleVolumeLeveling'
        ]) {
            assert.match(tab, new RegExp(`class="shortcutCapture"[^>]*id="${id}"|id="${id}"[^>]*class="shortcutCapture"`));
        }
        assert.equal(tab.includes('shortcutDisable'), true);
        assert.equal(tab.includes('id="resetKeyboardShortcuts"'), true);
        assert.equal(tab.includes('value="AltLeft+Equal"'), true);
        assert.equal(tab.includes('value="AltLeft+Minus"'), true);
        assert.equal(tab.includes('value="AltLeft+Digit0"'), true);
        assert.equal(tab.includes('value="AltLeft+KeyT"'), true);
        assert.equal(tab.includes('value="AltLeft+KeyS"'), true);
        assert.equal(tab.includes('value="AltLeft+KeyV"'), true);
    });

    it('keeps existing hotkey storage keys and player hotkeys unchanged', function () {
        const player = readSrc('options/tabs/player.html');
        const watch = readSrc('options/tabs/watch-page.html');
        assert.equal(player.includes('id="increaseSpeedHotkeys"'), true);
        assert.equal(player.includes('id="decreaseSpeedHotkeys"'), true);
        assert.equal(player.includes('id="resetSpeedHotkey"'), true);
        assert.equal(watch.includes('id="likeUnlikeHotkey"'), true);
        assert.equal(watch.includes('id="dislikeUndislikeHotkey"'), true);
        assert.equal(player.includes('shortcutSpeedUp'), false);
    });

    it('loads the shortcut scripts from the manifest without changing package.json', function () {
        const manifest = JSON.parse(readSrc('manifest.json'));
        const scripts = manifest.content_scripts[0].js;
        assert.equal(scripts.includes('shortcuts-core.js'), true);
        assert.equal(scripts.includes('tweaks/keyboard-shortcuts.js'), true);
        assert.equal(scripts.indexOf('shortcuts-core.js') < scripts.indexOf('tweaks/keyboard-shortcuts.js'), true);
        assert.equal(scripts.includes('main.js'), true);
        assert.equal(scripts.includes('tweaks/watch-page.js'), true);

        const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
        assert.equal(pkg.scripts.test, 'node --test tests/*.test.js');
        assert.deepEqual(Object.keys(pkg.scripts), ['test']);
    });

    it('adds locale strings near related keys for en, de, and pt_BR', function () {
        for (const locale of ['en', 'de', 'pt_BR']) {
            const raw = fs.readFileSync(path.join(__dirname, `../src/_locales/${locale}/messages.json`), 'utf8');
            const messages = JSON.parse(raw);
            for (const key of NEW_KEYS) {
                assert.equal(typeof messages[key]?.message, 'string', `${locale} missing ${key}`);
                assert.equal(messages[key].message.length > 0, true);
            }

            const keys = Object.keys(messages);
            assert.equal(keys.indexOf('keyboard_shortcuts') > keys.indexOf('community'), true);
            assert.equal(keys.indexOf('keyboard_shortcuts') < keys.indexOf('sponsorblock'), true);
            assert.equal(keys.indexOf('shortcut_speed_up') > keys.indexOf('increase_speed'), true);
            assert.equal(keys.indexOf('shortcut_toggle_theater') > keys.indexOf('theater_mode'), true);
            assert.equal(keys.indexOf('shortcut_skip_sponsorblock') > keys.indexOf('sb_skipped_segment'), true);
            assert.equal(keys.indexOf('shortcut_toggle_volume_leveling') > keys.indexOf('volume_leveling'), true);
            assert.equal(keys.indexOf('enable_keyboard_shortcuts') > keys.indexOf('key_binder_instruction'), true);
            assert.notEqual(keys[keys.length - 1], 'shortcut_toggle_volume_leveling');
        }
    });
});

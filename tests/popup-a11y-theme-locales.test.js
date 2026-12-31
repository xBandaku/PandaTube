const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_ACCENT_COLOR } = require('../src/options/polish/ui-theme.js');
const { bootPopup, readLocale, readSrc } = require('./helpers/popup');

const POPUP_KEYS = [
    'popup_quick_toggles',
    'popup_pause_all',
    'popup_reload_hint',
    'popup_open_options',
    'popup_hide_shorts_everywhere',
    'popup_channel_and_keyword_blockers',
    'popup_channel_blocker',
    'popup_keyword_blocker',
    'popup_sponsorblock',
    'popup_return_youtube_dislike',
    'popup_auto_max_quality',
    'popup_volume_leveling',
    'popup_auto_fullscreen',
    'popup_auto_theater'
];

describe('popup accessibility, theme, and locales', function () {
    it('labels every control and keeps a keyboard focus order', async function () {
        const { document } = await bootPopup({});
        const ids = [
            'pauseAll',
            'hideShortsEverywhere',
            'channelBlocker',
            'keywordBlocker',
            'sponsorBlock',
            'returnYoutubeDislike',
            'autoMaxQuality',
            'volumeLeveling',
            'autoFullscreen',
            'autoTheaterMode'
        ];

        for (const id of ids) {
            const input = document.getElementById(id);
            const label = input.closest('label');
            assert.equal(Boolean(label), true, id);
            assert.equal(label.contains(input), true);
            assert.equal(label.textContent.trim().length > 0, true);
        }

        const focusable = [...document.querySelectorAll('input, a, button')].map((el) => el.id);
        assert.deepEqual(focusable, [...ids, 'openOptions']);
        assert.equal(document.activeElement.id, 'pauseAll');
        assert.equal(document.getElementById('openOptions').textContent, 'Open full options');
        assert.equal(document.querySelector('form').getAttribute('aria-labelledby'), 'quickTogglesHeading');
    });

    it('opens the full options page from the popup link', async function () {
        const { document, mock } = await bootPopup({});
        document.getElementById('openOptions').dispatchEvent(new document.defaultView.MouseEvent('click', { bubbles: true }));
        assert.equal(mock.openedOptions, 1);
        assert.equal(readSrc('manifest.json').includes('"page": "options/options.html"'), true);
        assert.equal(JSON.parse(readSrc('manifest.json')).action.default_popup, 'popup/popup.html');
    });

    it('uses the PandaTube theme and stored accent color', async function () {
        const accent = 'hsla(210, 80%, 45%, 1)';
        const { document } = await bootPopup({
            enablePandaTubeUiTheme: true,
            pandaTubeAccentColor: accent
        });

        assert.equal(document.documentElement.classList.contains('pandaTubeTheme'), true);
        assert.equal(document.documentElement.style.getPropertyValue('--accent'), accent);
        assert.equal(document.documentElement.style.getPropertyValue('--panda-accent'), accent);
        assert.match(readSrc('popup/popup.css'), /--accent/);
        assert.match(readSrc('popup/popup.html'), /class="pandaTubeTheme"/);
    });

    it('falls back to the default PandaTube accent', async function () {
        const { document } = await bootPopup({});
        assert.equal(document.documentElement.style.getPropertyValue('--accent'), DEFAULT_ACCENT_COLOR);
    });

    it('drops the PandaTube popup look when the appearance toggle is off', async function () {
        const { document } = await bootPopup({ enablePandaTubeUiTheme: false });
        const css = readSrc('popup/popup.css');
        assert.equal(document.documentElement.classList.contains('pandaTubeTheme'), false);
        assert.match(css, /html\.pandaTubeTheme \{/);
        assert.match(css, /html\.pandaTubeTheme body \{/);
        assert.doesNotMatch(css, /^body \{[^}]*radial-gradient/m);
    });

    it('ships popup strings for en, de, and pt_BR near related keys', function () {
        for (const locale of ['en', 'de', 'pt_BR']) {
            const messages = readLocale(locale);
            const keys = Object.keys(messages);
            for (const key of POPUP_KEYS) {
                assert.equal(typeof messages[key]?.message, 'string', `${locale} missing ${key}`);
                assert.equal(messages[key].message.length > 0, true);
            }

            assert.equal(keys.indexOf('popup_auto_fullscreen'), keys.indexOf('auto_fullscreen') + 1);
            assert.equal(keys.indexOf('popup_auto_theater'), keys.indexOf('auto_theater_mode') + 1);
            assert.equal(keys.indexOf('popup_sponsorblock'), keys.indexOf('sponsorblock') + 1);
            assert.equal(keys.indexOf('popup_return_youtube_dislike'), keys.indexOf('return_youtube_dislike') + 1);
            assert.equal(keys.indexOf('popup_open_options') > keys.indexOf('enable_pandatube_ui_theme_sub_label'), true);
            assert.equal(keys.indexOf('popup_hide_shorts_everywhere'), keys.indexOf('hide_shorts_everywhere') + 1);
            assert.equal(keys.at(-1) === 'popup_open_options', false);
        }
    });

    it('localizes the popup from the active locale pack', async function () {
        const { document } = await bootPopup({}, { locale: 'de' });
        assert.equal(document.documentElement.lang, 'de');
        assert.equal(document.getElementById('openOptions').textContent, 'Alle Optionen öffnen');
        assert.equal(document.querySelector('[data-i18n="popup_pause_all"]').textContent, 'Alles auf dieser Website pausieren');
    });

    it('keeps the popup small and independent of the options page bundle', function () {
        const html = readSrc('popup/popup.html');
        const css = readSrc('popup/popup.css');
        const js = readSrc('popup/popup.js');
        assert.equal(html.includes('options/options.js'), false);
        assert.equal(html.includes('options.css'), false);
        assert.equal(css.length < 4000, true);
        assert.equal(js.length < 8000, true);
        assert.equal(html.includes('id="autoFullscreen"'), true);
    });
});

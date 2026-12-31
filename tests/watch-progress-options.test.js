const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readSrc } = require('./helpers/watch-progress');

const NEW_KEYS = [
    'resume_where_you_left_off',
    'resume_where_you_left_off_option_sub_label',
    'resume_min_length',
    'clear_watch_progress_history',
    'minutes',
    'clear'
];

test('player options expose resume controls that default to off and 3 minutes', () => {
    const html = readSrc('options/tabs/player.html');
    assert.equal(html.includes('id="resumeWatchProgress"'), true);
    assert.equal(html.includes('id="resumeWatchProgressMinMinutes"'), true);
    assert.equal(html.includes('id="clearWatchProgressHistory"'), true);
    assert.equal(html.includes('value="3"'), true);
    assert.doesNotMatch(html, /id="resumeWatchProgress"[^>]*checked/);
    assert.equal(html.includes('id="autoResume"'), true);
    assert.equal(html.includes('id="hideWatchVideos"'), false);
});

test('clear-history button removes the local position history key', () => {
    const optionsJs = readSrc('options/options.js');
    assert.equal(optionsJs.includes("chrome.storage.local.remove('watchProgressHistory')"), true);
});

test('manifest loads the resume tweak without dropping existing scripts', () => {
    const manifest = JSON.parse(readSrc('manifest.json'));
    const scripts = manifest.content_scripts[0].js;
    assert.equal(scripts.includes('tweaks/watch-progress.js'), true);
    assert.equal(scripts.includes('tweaks/homepage.js'), true);
    assert.equal(scripts.includes('tweaks/player.js'), true);
});

test('locale strings exist for en, de, and pt_BR near related keys', () => {
    for (const locale of ['en', 'de', 'pt_BR']) {
        const raw = fs.readFileSync(path.join(__dirname, `../src/_locales/${locale}/messages.json`), 'utf8');
        const messages = JSON.parse(raw);
        for (const key of NEW_KEYS) {
            assert.equal(typeof messages[key]?.message, 'string', `${locale} missing ${key}`);
            assert.equal(messages[key].message.length > 0, true);
        }

        const resumeIndex = raw.indexOf('"resume_where_you_left_off"');
        const autoResumeIndex = raw.indexOf('"automatic_resume"');
        const autoScrollIndex = raw.indexOf('"auto_scroll_shorts"');
        assert.equal(resumeIndex > autoResumeIndex, true);
        assert.equal(resumeIndex < autoScrollIndex, true);

        const minutesIndex = raw.indexOf('"minutes"');
        const secondsIndex = raw.indexOf('"seconds"');
        assert.equal(minutesIndex > secondsIndex, true);

        const clearIndex = raw.indexOf('"clear"');
        const opacityIndex = raw.indexOf('"opacity"');
        assert.equal(clearIndex > opacityIndex, true);
    }
});

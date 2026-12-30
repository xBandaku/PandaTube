const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readSrc } = require('./helpers/cleanup');

const NEW_KEYS = [
    'cleanup',
    'hide_shorts_everywhere',
    'hide_shorts_everywhere_option_sub_label',
    'channel_blocker',
    'channel_blocker_option_sub_label',
    'blocked_channels',
    'channel_name_or_handle',
    'keyword_blocker',
    'keyword_blocker_option_sub_label',
    'blocked_keywords',
    'keyword'
];

test('cleanup options exist and default to off or empty', () => {
    const html = readSrc('options/tabs/cleanup.html');
    assert.equal(html.includes('id="hideShortsEverywhere"'), true);
    assert.equal(html.includes('id="channelBlocker"'), true);
    assert.equal(html.includes('id="keywordBlocker"'), true);
    assert.equal(html.includes('id="blockedChannels"'), true);
    assert.equal(html.includes('id="blockedKeywords"'), true);
    assert.equal(html.includes('checked'), false);
});

test('cleanup tab is wired into the options page without renaming existing tabs', () => {
    const optionsHtml = readSrc('options/options.html');
    const optionsJs = readSrc('options/options.js');
    assert.equal(optionsHtml.includes('data-text="cleanup"'), true);
    assert.equal(optionsHtml.includes('id="cleanup"'), true);
    assert.equal(optionsHtml.includes('data-text="homepage"'), true);
    assert.equal(optionsJs.includes('options/tabs/cleanup.html'), true);
    assert.equal(optionsJs.includes('options/tabs/homepage.html'), true);
});

test('new tweak files are loaded by the manifest', () => {
    const manifest = JSON.parse(readSrc('manifest.json'));
    const scripts = manifest.content_scripts[0].js;
    assert.equal(scripts.includes('tweaks/cleanup-hide-shorts.js'), true);
    assert.equal(scripts.includes('tweaks/cleanup-channel-blocker.js'), true);
    assert.equal(scripts.includes('tweaks/cleanup-keyword-blocker.js'), true);
    assert.equal(scripts.includes('tweaks/homepage.js'), true);
});

test('locale strings exist for en, de, and pt_BR', () => {
    for (const locale of ['en', 'de', 'pt_BR']) {
        const messages = JSON.parse(fs.readFileSync(path.join(__dirname, `../src/_locales/${locale}/messages.json`), 'utf8'));
        for (const key of NEW_KEYS) {
            assert.equal(typeof messages[key]?.message, 'string', `${locale} missing ${key}`);
            assert.equal(messages[key].message.length > 0, true);
        }
        assert.equal(typeof messages.hide.message, 'string');
        assert.equal(typeof messages.shorts.message, 'string');
    }
});

test('dev test setup is not referenced by the extension manifest', () => {
    const manifest = readSrc('manifest.json');
    assert.equal(manifest.includes('tests/'), false);
    assert.equal(manifest.includes('jsdom'), false);
    assert.equal(manifest.includes('package.json'), false);
});

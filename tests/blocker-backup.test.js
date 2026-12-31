const test = require('node:test');
const assert = require('node:assert/strict');
const {
    createBackup,
    parseBackup,
    serializeBackup
} = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish');
const { keywordMatch, localeMessages, readSrc } = require('./helpers/blocker');

test('settings export includes blocked channel and keyword lists', async () => {
    const catalog = await loadExtensionCatalog();
    assert.equal(catalog.blockedChannels, 'list');
    assert.equal(catalog.blockedKeywords, 'keywordList');

    const settings = {
        channelBlocker: true,
        keywordBlocker: true,
        blockedChannels: ['@SpamChannel'],
        blockedKeywords: [
            { text: 'prank', mode: 'substring' },
            { text: 'cat', mode: 'word' },
            { text: 'news|live', mode: 'regex' }
        ]
    };

    const backup = createBackup(settings, { exportedAt: '2026-12-31T00:00:00.000Z' });
    assert.equal(backup.blockLists.blockedChannels[0], '@SpamChannel');
    assert.equal(backup.blockLists.blockedKeywords[1].mode, 'word');

    const parsed = parseBackup(serializeBackup(settings), catalog);
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.settings.blockedChannels, ['@SpamChannel']);
    assert.deepEqual(parsed.settings.blockedKeywords, settings.blockedKeywords);
});

test('legacy string keyword lists still import and migrate', async () => {
    const catalog = await loadExtensionCatalog();
    const parsed = parseBackup(JSON.stringify({
        blockedKeywords: ['prank', 'news'],
        blockedChannels: ['SpamChannel']
    }), catalog);

    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.settings.blockedKeywords, ['prank', 'news']);
    assert.deepEqual(keywordMatch.migrateKeywordList(parsed.settings.blockedKeywords), [
        { text: 'prank', mode: 'substring' },
        { text: 'news', mode: 'substring' }
    ]);
});

test('block lists can be restored from the backup blockLists field', async () => {
    const catalog = await loadExtensionCatalog();
    const parsed = parseBackup(JSON.stringify({
        schema: 'pandatube-settings',
        version: 1,
        settings: { channelBlocker: true },
        blockLists: {
            blockedChannels: ['Noise Channel'],
            blockedKeywords: [{ text: 'prank', mode: 'substring' }]
        }
    }), catalog);

    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.settings.blockedChannels, ['Noise Channel']);
    assert.deepEqual(parsed.settings.blockedKeywords, [{ text: 'prank', mode: 'substring' }]);
});

test('cleanup options keep the original storage keys', () => {
    const html = readSrc('options/tabs/cleanup.html');
    assert.equal(html.includes('id="blockedChannels"'), true);
    assert.equal(html.includes('id="blockedKeywords"'), true);
    assert.equal(html.includes('id="channelBlocker"'), true);
    assert.equal(html.includes('id="keywordBlocker"'), true);

    const manifest = JSON.parse(readSrc('manifest.json'));
    assert.equal(manifest.permissions.includes('contextMenus'), true);
    assert.equal(manifest.content_scripts[0].js.includes('keyword-match.js'), true);
    assert.equal(manifest.background.service_worker, 'background.js');

    for (const locale of ['en', 'de', 'pt_BR']) {
        const messages = localeMessages(locale);
        assert.equal(typeof messages.blocked_channels.message, 'string');
        assert.equal(typeof messages.blocked_keywords.message, 'string');
    }
});

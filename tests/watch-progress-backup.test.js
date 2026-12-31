const test = require('node:test');
const assert = require('node:assert/strict');
const {
    createBackup,
    omitWatchProgressHistory,
    parseBackup,
    serializeBackup
} = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish.js');
const { readSrc } = require('./helpers/watch-progress');

test('new resume settings are in the export catalog and history is not', async () => {
    const catalog = await loadExtensionCatalog();
    assert.equal(catalog.resumeWatchProgress, 'boolean');
    assert.equal(catalog.resumeWatchProgressMinMinutes, 'number');
    assert.equal(catalog.hideWatchVideos, 'string');
    assert.equal(catalog.dimWatchVideos, 'string');
    assert.equal(catalog.watchProgressHistory, undefined);
    assert.equal(catalog.clearWatchProgressHistory, undefined);
});

test('export omits playback position history and keeps resume settings', () => {
    const backup = createBackup({
        resumeWatchProgress: true,
        resumeWatchProgressMinMinutes: 3,
        hideWatchVideos: '90-100%',
        watchProgressHistory: { resumeVid01: { t: 90, d: 600, u: 1 } }
    });
    assert.equal(backup.settings.resumeWatchProgress, true);
    assert.equal(backup.settings.resumeWatchProgressMinMinutes, 3);
    assert.equal(backup.settings.hideWatchVideos, '90-100%');
    assert.equal(backup.settings.watchProgressHistory, undefined);

    const stripped = omitWatchProgressHistory({
        resumeWatchProgress: false,
        watchProgressHistory: { a: { t: 1 } }
    });
    assert.deepEqual(stripped, { resumeWatchProgress: false });
});

test('import ignores position history even if a backup file contains it', async () => {
    const catalog = await loadExtensionCatalog();
    const parsed = parseBackup(serializeBackup({
        resumeWatchProgress: true,
        resumeWatchProgressMinMinutes: 5,
        watchProgressHistory: { resumeVid01: { t: 12, d: 400, u: 2 } }
    }), catalog);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.settings.resumeWatchProgress, true);
    assert.equal(parsed.settings.resumeWatchProgressMinMinutes, 5);
    assert.equal(parsed.settings.watchProgressHistory, undefined);
});

test('legacy clipboard export path also strips position history', () => {
    const polish = readSrc('options/polish/polish.js');
    assert.equal(polish.includes('omitWatchProgressHistory'), true);
});

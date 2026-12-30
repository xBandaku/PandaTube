const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const {
    BACKUP_SCHEMA,
    BACKUP_VERSION,
    createBackup,
    mergeImportedSettings,
    parseBackup,
    previewBackup,
    serializeBackup
} = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish.js');

const catalog = {
    hideShorts: 'boolean',
    videosPerRow: 'boolean',
    maxNumOfColumns: 'string',
    vfOpacity: 'number',
    customJs: 'string',
    customCss: 'string',
    perChannelSpeeds: 'list',
    enablePandaTubeUiTheme: 'boolean',
    pandaTubeAccentColor: 'string',
    ylspPage: 'endpoint',
    videoFilters: 'filters'
};

describe('settings export', () => {
    it('writes a schema and version field around all settings', () => {
        const backup = createBackup({ hideShorts: true, customJs: 'console.log(1)' }, { exportedAt: '2026-12-30T00:00:00.000Z' });
        assert.equal(backup.schema, BACKUP_SCHEMA);
        assert.equal(backup.version, BACKUP_VERSION);
        assert.equal(backup.settings.hideShorts, true);
        assert.equal(backup.settings.customJs, 'console.log(1)');
        assert.match(serializeBackup({ hideShorts: false }), /"schema": "pandatube-settings"/);
    });
});

describe('settings import validation', () => {
    it('rejects malformed JSON and non-object files', () => {
        assert.equal(parseBackup('{', catalog).ok, false);
        assert.equal(parseBackup('[]', catalog).error, 'malformed');
        assert.equal(parseBackup('"nope"', catalog).error, 'malformed');
        assert.equal(parseBackup('', catalog).error, 'malformed');
    });

    it('rejects unknown types for known settings', () => {
        const parsed = parseBackup(JSON.stringify({ hideShorts: 'yes', vfOpacity: true }), catalog);
        assert.equal(parsed.ok, false);
        assert.equal(parsed.error, 'unknown_type');
        assert.equal(parsed.typeErrors.length, 2);
    });

    it('ignores unknown keys, including keys from future packs', () => {
        const parsed = parseBackup(JSON.stringify({
            schema: BACKUP_SCHEMA,
            version: 99,
            futureTopLevel: { anything: true },
            settings: {
                hideShorts: true,
                futurePackOption: 'enabled',
                anotherFutureFlag: 12
            }
        }), catalog);

        assert.equal(parsed.ok, true);
        assert.deepEqual(parsed.settings, { hideShorts: true });
        assert.deepEqual(parsed.ignoredKeys.sort(), ['anotherFutureFlag', 'futurePackOption']);
    });

    it('accepts the legacy clipboard object used by yt-tweaks', () => {
        const parsed = parseBackup(JSON.stringify({ hideShorts: false, maxNumOfColumns: '4' }), catalog);
        assert.equal(parsed.ok, true);
        assert.equal(parsed.meta.legacy, true);
        assert.equal(parsed.settings.hideShorts, false);
        assert.equal(parsed.settings.maxNumOfColumns, '4');
    });

    it('accepts stored YouTube endpoint objects and video filter maps', () => {
        const parsed = parseBackup(JSON.stringify({
            ylspPage: { commandMetadata: { webCommandMetadata: { url: '/feed/subscriptions' } } },
            videoFilters: { saturate: 120, brightness: 90 }
        }), catalog);
        assert.equal(parsed.ok, true);
        assert.equal(parsed.settings.videoFilters.saturate, 120);
        assert.equal(typeof parsed.settings.ylspPage, 'object');
    });

    it('never treats imported strings as executable code', () => {
        const parsed = parseBackup(JSON.stringify({
            customJs: 'throw new Error("executed")',
            customCss: 'body{color:red}'
        }), catalog);
        assert.equal(parsed.ok, true);
        assert.equal(parsed.settings.customJs, 'throw new Error("executed")');
        assert.equal(typeof parsed.settings.customJs, 'string');
    });
});

describe('settings round-trip', () => {
    it('exports and imports the same known settings', async () => {
        const liveCatalog = await loadExtensionCatalog();
        assert.equal(liveCatalog.hideShorts, 'boolean');
        assert.equal(liveCatalog.customJs, 'string');
        assert.equal(liveCatalog.pandaTubeAccentColor, 'string');

        const original = {
            hideShorts: true,
            maxNumOfColumns: '5',
            customCss: '/* panda */',
            enablePandaTubeUiTheme: true,
            pandaTubeAccentColor: 'hsla(0, 72%, 51%, 1)',
            perChannelSpeeds: { 'Some Channel': 1.5 }
        };

        const exported = serializeBackup(original);
        const parsed = parseBackup(exported, liveCatalog);
        assert.equal(parsed.ok, true);
        assert.deepEqual(parsed.settings, original);

        const restored = mergeImportedSettings({}, parsed.settings);
        assert.deepEqual(restored, original);

        const preview = previewBackup(parsed, { hideShorts: false });
        assert.equal(preview.changeCount > 0, true);
    });
});

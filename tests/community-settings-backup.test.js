const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseBackup, serializeBackup } = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish.js');

const COMMUNITY_KEYS = {
    sponsorBlock: 'boolean',
    sbSponsor: 'string',
    sbSelfpromo: 'string',
    sbInteraction: 'string',
    sbIntro: 'string',
    sbOutro: 'string',
    sbPreview: 'string',
    sbHook: 'string',
    sbMusicOfftopic: 'string',
    sbFiller: 'string',
    sbPoiHighlight: 'string',
    sbExclusiveAccess: 'string',
    returnYoutubeDislike: 'boolean'
};

describe('community settings backup', function () {
    it('includes SponsorBlock and Return YouTube Dislike keys in the live catalog', async function () {
        const catalog = await loadExtensionCatalog();
        for (const [key, type] of Object.entries(COMMUNITY_KEYS)) {
            assert.equal(catalog[key], type, `missing catalog entry for ${key}`);
        }
    });

    it('exports and imports SponsorBlock and Return YouTube Dislike settings', async function () {
        const catalog = await loadExtensionCatalog();
        const original = {
            sponsorBlock: true,
            sbSponsor: 'skip',
            sbIntro: 'mute',
            sbFiller: 'show',
            returnYoutubeDislike: true
        };

        const parsed = parseBackup(serializeBackup(original), catalog);
        assert.equal(parsed.ok, true);
        assert.deepEqual(parsed.settings, original);
        assert.deepEqual(parsed.ignoredKeys, []);
    });
});

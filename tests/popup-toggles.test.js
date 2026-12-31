const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
    FEATURE_TOGGLES,
    LIVE_TOGGLE_IDS,
    PAUSE_SITES_KEY,
    featureWrite,
    pauseWrite,
    readToggleState
} = require('../src/popup/popup.js');
const { bootPopup, checkbox, readSrc, toggleCheckbox } = require('./helpers/popup');

describe('popup quick toggles', function () {
    it('exposes the requested feature keys including autoFullscreen', function () {
        assert.deepEqual(LIVE_TOGGLE_IDS, [
            'hideShortsEverywhere',
            'channelBlocker',
            'keywordBlocker',
            'sponsorBlock',
            'returnYoutubeDislike',
            'autoMaxQuality',
            'volumeLeveling',
            'autoFullscreen',
            'autoTheaterMode'
        ]);
        assert.equal(LIVE_TOGGLE_IDS.includes('autoFullscreen'), true);
        assert.equal(readSrc('popup/popup.html').includes('id="autoFullscreen"'), true);
        assert.equal(readSrc('options/tabs/player.html').includes('id="autoFullscreen"'), true);
    });

    it('reads the same storage keys as the options page', async function () {
        const { document } = await bootPopup({
            hideShortsEverywhere: true,
            channelBlocker: true,
            keywordBlocker: false,
            sponsorBlock: true,
            returnYoutubeDislike: true,
            autoMaxQuality: true,
            volumeLeveling: false,
            autoFullscreen: true,
            autoTheaterMode: true
        });

        assert.equal(checkbox(document, 'hideShortsEverywhere').checked, true);
        assert.equal(checkbox(document, 'channelBlocker').checked, true);
        assert.equal(checkbox(document, 'keywordBlocker').checked, false);
        assert.equal(checkbox(document, 'sponsorBlock').checked, true);
        assert.equal(checkbox(document, 'returnYoutubeDislike').checked, true);
        assert.equal(checkbox(document, 'autoMaxQuality').checked, true);
        assert.equal(checkbox(document, 'volumeLeveling').checked, false);
        assert.equal(checkbox(document, 'autoFullscreen').checked, true);
        assert.equal(checkbox(document, 'autoTheaterMode').checked, true);
        assert.equal(checkbox(document, 'pauseAll').checked, false);
    });

    it('writes the same storage keys as the options page', async function () {
        const { document, mock } = await bootPopup({});

        for (const id of LIVE_TOGGLE_IDS) {
            await toggleCheckbox(document, id, true);
        }

        for (const id of LIVE_TOGGLE_IDS) {
            assert.equal(mock.store[id], true, id);
        }

        assert.deepEqual(featureWrite('hideShortsEverywhere', true), { hideShortsEverywhere: true });
        assert.deepEqual(featureWrite('autoFullscreen', true), { autoFullscreen: true });
        assert.equal(featureWrite('pausedSites', true), null);
    });

    it('does not invent duplicate feature keys', function () {
        const html = readSrc('popup/popup.html');
        const options = [
            readSrc('options/tabs/cleanup.html'),
            readSrc('options/tabs/community.html'),
            readSrc('options/tabs/player.html')
        ].join('\n');

        for (const toggle of FEATURE_TOGGLES) {
            assert.equal(html.includes(`id="${toggle.id}"`), true);
            assert.equal(options.includes(`id="${toggle.id}"`), true);
        }
    });

    it('reads stored values as booleans only', function () {
        const state = readToggleState({ hideShortsEverywhere: 'yes', sponsorBlock: true });
        assert.equal(state.hideShortsEverywhere, false);
        assert.equal(state.sponsorBlock, true);
        assert.equal(state.pauseAll, false);
        assert.equal(PAUSE_SITES_KEY, 'pausedSites');
        assert.deepEqual(pauseWrite({}, 'www.youtube.com', true), {
            pausedSites: { 'www.youtube.com': true }
        });
    });
});

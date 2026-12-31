const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { loadShortcutRuntime, dispatchChord, core } = require('./helpers/shortcuts');

function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

describe('SponsorBlock skip shortcut', function () {
    it('skips the current segment only when SponsorBlock is enabled', async function () {
        const runtime = loadShortcutRuntime({
            withSponsorBlock: true,
            fetchCommunityApi: async function () {
                return [{
                    videoID: 'dQw4w9WgXcQ',
                    segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 's1' }]
                }];
            }
        });

        runtime.video.currentTime = 12;
        runtime.init({ enableKeyboardShortcuts: true, sponsorBlock: false });
        dispatchChord(runtime, core.DEFAULT_SHORTCUTS.shortcutSkipSponsorBlock);
        assert.equal(runtime.video.currentTime, 12);

        const enabled = loadShortcutRuntime({
            withSponsorBlock: true,
            fetchCommunityApi: async function () {
                return [{
                    videoID: 'dQw4w9WgXcQ',
                    segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 's1' }]
                }];
            }
        });
        enabled.video.currentTime = 12;
        enabled.init({ enableKeyboardShortcuts: true, sponsorBlock: true });
        await wait(80);
        enabled.video.currentTime = 12;
        dispatchChord(enabled, core.DEFAULT_SHORTCUTS.shortcutSkipSponsorBlock);
        assert.equal(enabled.video.currentTime, 20);
    });
});

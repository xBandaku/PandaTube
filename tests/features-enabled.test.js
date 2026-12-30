const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { createDom, createYtTweaks, loadCommunityTweaks, wait } = require('./helpers/community');

describe('community features request only the minimum API data when enabled', function () {
    let context;
    let fetchCalls;

    before(async function () {
        const button = '<dislike-button-view-model><button aria-label="Dislike this video"></button></dislike-button-view-model>';
        const dom = createDom(`<!doctype html><html><body><div class="html5-video-player"><video class="html5-main-video"></video><div class="ytp-progress-bar" aria-valuemax="100"></div></div>${button}</body></html>`);
        const setup = createYtTweaks(function (url) {
            if (url.includes('returnyoutubedislikeapi.com')) {
                return { id: 'dQw4w9WgXcQ', dislikes: 12500, likes: 10 };
            }
            return [{
                videoID: 'dQw4w9WgXcQ',
                segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 's1' }]
            }];
        });
        fetchCalls = setup.fetchCalls;
        context = dom.getInternalVMContext();
        context.ytTweaks = setup.ytTweaks;
        loadCommunityTweaks(dom, { context });

        for (const tweak of context.ytTweaks.tweaks) {
            tweak({ sponsorBlock: true, returnYoutubeDislike: true });
        }
        await wait(100);
    });

    it('sends a SponsorBlock hash prefix and an RYD video ID only', function () {
        assert.equal(fetchCalls.length, 2);
        const sb = fetchCalls.find(function (url) { return url.includes('sponsor.ajay.app'); });
        const ryd = fetchCalls.find(function (url) { return url.includes('returnyoutubedislikeapi.com'); });
        assert.equal(sb.startsWith('https://sponsor.ajay.app/api/skipSegments/5f6b0?'), true);
        assert.equal(sb.includes('dQw4w9WgXcQ'), false);
        assert.equal(ryd, 'https://returnyoutubedislikeapi.com/votes?videoId=dQw4w9WgXcQ');
        assert.equal(context.document.querySelector('.yttw-ryd-count')?.textContent, '12.5K');
    });
});

const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

describe('community features request only the minimum API data when enabled', function () {
    let context;
    let fetchCalls;

    before(async function () {
        const button = '<dislike-button-view-model><button aria-label="Dislike this video"></button></dislike-button-view-model>';
        const dom = new JSDOM(`<!doctype html><html><body><div class="html5-video-player"><video class="html5-main-video"></video><div class="ytp-progress-bar" aria-valuemax="100"></div></div>${button}</body></html>`, {
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            runScripts: 'outside-only'
        });
        fetchCalls = [];
        context = dom.getInternalVMContext();
        context.ytTweaks = {
            tweaks: [],
            sheet: { textContent: '' },
            getMessage: async function () { return 'Skipped'; },
            fetchCommunityApi: async function (url) {
                fetchCalls.push(url);
                if (url.includes('returnyoutubedislikeapi.com')) {
                    return { id: 'dQw4w9WgXcQ', dislikes: 12500, likes: 10 };
                }
                return [{
                    videoID: 'dQw4w9WgXcQ',
                    segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 's1' }]
                }];
            },
            getWatchVideoId: function () { return 'dQw4w9WgXcQ'; }
        };
        Object.defineProperty(context, 'crypto', { configurable: true, value: global.crypto });
        context.TextEncoder = TextEncoder;
        context.MutationObserver = dom.window.MutationObserver;

        for (const file of ['src/tweaks/sponsorblock.js', 'src/tweaks/return-youtube-dislike.js']) {
            vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
        }

        for (const tweak of context.ytTweaks.tweaks) {
            tweak({ sponsorBlock: true, returnYoutubeDislike: true });
        }
        await new Promise(function (resolve) { setTimeout(resolve, 100); });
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

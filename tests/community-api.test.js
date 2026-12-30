const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const helpers = require('../src/tweaks/sponsorblock.js');
const ryd = require('../src/tweaks/return-youtube-dislike.js');

describe('community API allowlist and fetch bridge', function () {
    let api;
    let fetchCalls;

    before(function () {
        const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
        global.window = dom.window;
        global.document = dom.window.document;
        global.CustomEvent = dom.window.CustomEvent;
        fetchCalls = [];
        global.fetch = async function (url, options) {
            fetchCalls.push({ url: url, options: options });
            if (String(url).includes('returnyoutubedislikeapi.com')) {
                return {
                    ok: true,
                    status: 200,
                    text: async function () { return JSON.stringify({ id: 'dQw4w9WgXcQ', dislikes: 42, likes: 100 }); }
                };
            }
            return {
                ok: true,
                status: 200,
                text: async function () { return JSON.stringify([]); }
            };
        };
        api = require('../src/community-api.js');
    });

    beforeEach(function () {
        fetchCalls.length = 0;
    });

    after(function () {
        delete require.cache[require.resolve('../src/community-api.js')];
    });

    it('allows only the hash-prefix SponsorBlock lookup and the RYD votes lookup', function () {
        const prefixUrl = helpers.buildSkipSegmentsUrl('5f6b0');
        assert.equal(api.isAllowedCommunityUrl(prefixUrl), true);
        assert.equal(api.isAllowedCommunityUrl(ryd.buildVotesUrl('dQw4w9WgXcQ')), true);

        assert.equal(api.isAllowedCommunityUrl('https://sponsor.ajay.app/api/skipSegments?videoID=dQw4w9WgXcQ'), false);
        assert.equal(api.isAllowedCommunityUrl('https://sponsor.ajay.app/api/skipSegments/5f6b0?videoID=dQw4w9WgXcQ'), false);
        assert.equal(api.isAllowedCommunityUrl('https://sponsor.ajay.app/api/viewedVideoSponsorTime?UUID=abc'), false);
        assert.equal(api.isAllowedCommunityUrl('https://returnyoutubedislikeapi.com/votes?videoId=dQw4w9WgXcQ&userId=1'), false);
        assert.equal(api.isAllowedCommunityUrl('https://example.com/votes?videoId=dQw4w9WgXcQ'), false);
        assert.equal(api.isAllowedCommunityUrl('http://sponsor.ajay.app/api/skipSegments/5f6b0'), false);
    });

    it('fetches an allowed URL and returns parsed JSON', async function () {
        const result = await new Promise(function (resolve) {
            document.addEventListener('yttwCommunityResponse', function handler(e) {
                document.removeEventListener('yttwCommunityResponse', handler);
                resolve(JSON.parse(e.detail));
            });
            api.handleCommunityRequest({
                detail: JSON.stringify({
                    id: 'req1',
                    url: ryd.buildVotesUrl('dQw4w9WgXcQ')
                })
            });
        });

        assert.equal(fetchCalls.length, 1);
        assert.equal(fetchCalls[0].url, 'https://returnyoutubedislikeapi.com/votes?videoId=dQw4w9WgXcQ');
        assert.equal(fetchCalls[0].options.method, 'GET');
        assert.equal(fetchCalls[0].options.credentials, 'omit');
        assert.equal(result.ok, true);
        assert.equal(result.data.dislikes, 42);
    });

    it('does not fetch blocked URLs', async function () {
        const result = await new Promise(function (resolve) {
            document.addEventListener('yttwCommunityResponse', function handler(e) {
                document.removeEventListener('yttwCommunityResponse', handler);
                resolve(JSON.parse(e.detail));
            });
            api.handleCommunityRequest({
                detail: JSON.stringify({
                    id: 'req2',
                    url: 'https://sponsor.ajay.app/api/skipSegments?videoID=dQw4w9WgXcQ'
                })
            });
        });

        assert.equal(fetchCalls.length, 0);
        assert.equal(result.ok, false);
        assert.equal(result.error, 'blocked');
    });
});

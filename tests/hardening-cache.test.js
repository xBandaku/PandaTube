const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const helpers = require('../src/tweaks/sponsorblock.js');
const ryd = require('../src/tweaks/return-youtube-dislike.js');
const { createDom, requestCommunity, createSessionStorage, jsonResponse } = require('./helpers/hardening');
const { loadBackground } = require('./helpers/blocker');

describe('community API response cache', function () {
    let api;
    let fetchCalls;
    let fetchImpl;
    let session;

    before(function () {
        const dom = createDom('<!doctype html><html><body></body></html>');
        global.window = dom.window;
        global.document = dom.window.document;
        global.CustomEvent = dom.window.CustomEvent;
    });

    beforeEach(async function () {
        fetchCalls = [];
        session = createSessionStorage();
        global.chrome = { storage: { session: session.area } };
        fetchImpl = async function (url) {
            fetchCalls.push(String(url));
            if (String(url).includes('returnyoutubedislikeapi.com')) {
                return jsonResponse(200, { id: 'dQw4w9WgXcQ', dislikes: 42, likes: 100 });
            }
            return jsonResponse(200, []);
        };
        global.fetch = function (url, options) {
            return fetchImpl(url, options);
        };
        delete require.cache[require.resolve('../src/community-api.js')];
        api = require('../src/community-api.js');
        await api.resetCommunityCache();
        fetchCalls.length = 0;
    });

    after(function () {
        delete require.cache[require.resolve('../src/community-api.js')];
        delete global.chrome;
    });

    it('reuses a Return YouTube Dislike response for the same video within the TTL', async function () {
        const url = ryd.buildVotesUrl('dQw4w9WgXcQ');
        const first = await requestCommunity(api, 'ryd1', url);
        const second = await requestCommunity(api, 'ryd2', url);

        assert.equal(first.ok, true);
        assert.equal(first.data.dislikes, 42);
        assert.equal(second.data.dislikes, 42);
        assert.equal(fetchCalls.length, 1);
        assert.equal(fetchCalls[0], url);
        assert.equal(api.RYD_TTL_MS, 10 * 60 * 1000);
    });

    it('reuses a SponsorBlock hash-prefix response within the TTL', async function () {
        const url = helpers.buildSkipSegmentsUrl('5f6b0');
        await requestCommunity(api, 'sb1', url);
        await requestCommunity(api, 'sb2', url);

        assert.equal(fetchCalls.length, 1);
        assert.equal(fetchCalls[0].includes('dQw4w9WgXcQ'), false);
        assert.equal(api.SPONSORBLOCK_TTL_MS, 30 * 60 * 1000);
    });

    it('dedupes in-flight requests for the same URL', async function () {
        let release;
        fetchImpl = function (url) {
            fetchCalls.push(String(url));
            return new Promise(function (resolve) {
                release = function () {
                    resolve(jsonResponse(200, { id: 'dQw4w9WgXcQ', dislikes: 7, likes: 9 }));
                };
            });
        };

        const url = ryd.buildVotesUrl('dQw4w9WgXcQ');
        const pending = Promise.all([
            requestCommunity(api, 'a', url),
            requestCommunity(api, 'b', url)
        ]);
        await new Promise(function (resolve) { setTimeout(resolve, 20); });
        assert.equal(fetchCalls.length, 1);
        release();
        const [first, second] = await pending;
        assert.equal(first.data.dislikes, 7);
        assert.equal(second.data.dislikes, 7);
        assert.equal(fetchCalls.length, 1);
    });

    it('backs off after HTTP 429 and does not send another request during the wait', async function () {
        fetchImpl = async function (url) {
            fetchCalls.push(String(url));
            return jsonResponse(429, { error: 'slow down' }, { 'Retry-After': '30' });
        };

        const url = ryd.buildVotesUrl('dQw4w9WgXcQ');
        const first = await requestCommunity(api, 'r1', url);
        const second = await requestCommunity(api, 'r2', url);

        assert.equal(first.status, 429);
        assert.equal(second.status, 429);
        assert.equal(fetchCalls.length, 1);
    });

    it('reads a still-fresh entry from chrome.storage.session after memory is cleared', async function () {
        const url = ryd.buildVotesUrl('dQw4w9WgXcQ');
        await requestCommunity(api, 's1', url);
        assert.equal(fetchCalls.length, 1);

        delete require.cache[require.resolve('../src/community-api.js')];
        api = require('../src/community-api.js');
        const cached = await requestCommunity(api, 's2', url);
        assert.equal(cached.data.dislikes, 42);
        assert.equal(fetchCalls.length, 1);
    });

    it('evicts the oldest entry when the cache exceeds its size bound', async function () {
        fetchImpl = async function (url) {
            fetchCalls.push(String(url));
            const videoId = new URL(url).searchParams.get('videoId');
            return jsonResponse(200, { id: videoId, dislikes: 1, likes: 2 });
        };

        const urls = [];
        for (let i = 0; i < api.MAX_CACHE_ENTRIES + 1; i++) {
            const videoId = 'v' + String(i).padStart(10, '0');
            urls.push(ryd.buildVotesUrl(videoId));
            await requestCommunity(api, 'c' + i, urls[i]);
        }
        assert.equal(fetchCalls.length, api.MAX_CACHE_ENTRIES + 1);

        await requestCommunity(api, 'again-first', urls[0]);
        assert.equal(fetchCalls.length, api.MAX_CACHE_ENTRIES + 2);

        await requestCommunity(api, 'again-last', urls[urls.length - 1]);
        assert.equal(fetchCalls.length, api.MAX_CACHE_ENTRIES + 2);
    });

    it('exposes chrome.storage.session to content scripts from the background worker', async function () {
        const calls = [];
        loadBackground({
            runtime: {
                onInstalled: { addListener() { } },
                onStartup: { addListener() { } }
            },
            storage: {
                local: { async get() { return {}; } },
                session: {
                    async setAccessLevel(options) {
                        calls.push(options);
                    }
                },
                onChanged: { addListener() { } }
            },
            i18n: { getMessage() { return ''; } },
            contextMenus: {
                async removeAll() { },
                create() { },
                onClicked: { addListener() { } }
            },
            tabs: { sendMessage() { return Promise.resolve(); } }
        });

        assert.equal(calls.length, 1);
        assert.equal(calls[0].accessLevel, 'TRUSTED_AND_UNTRUSTED_CONTEXTS');
    });

    it('does not change the SponsorBlock or RYD request URLs', async function () {
        const sb = helpers.buildSkipSegmentsUrl('5f6b0');
        const votes = ryd.buildVotesUrl('dQw4w9WgXcQ');
        await requestCommunity(api, 'u1', sb);
        await requestCommunity(api, 'u2', votes);

        assert.equal(fetchCalls[0], sb);
        assert.equal(fetchCalls[1], votes);
        assert.equal(sb.includes('videoID'), false);
        assert.deepEqual([...new URL(votes).searchParams.keys()], ['videoId']);
    });
});

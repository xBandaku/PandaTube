const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const helpers = require('../src/tweaks/sponsorblock.js');
const { readSrc } = require('./helpers/community');

describe('SponsorBlock helpers', function () {
    it('hashes a video ID to the documented SHA-256 prefix and never puts the raw ID in the URL', async function () {
        const videoId = 'dQw4w9WgXcQ';
        const hash = await helpers.sha256Hex(videoId);
        assert.equal(hash, '5f6b0b4e201f2a7e66927abb5cadeec81624dcc8efe6644b78aa182213f653a2');

        const prefix = await helpers.hashPrefix(videoId);
        assert.equal(prefix, '5f6b0');
        assert.equal(prefix.length, 5);

        const url = helpers.buildSkipSegmentsUrl(prefix);
        assert.equal(url.startsWith('https://sponsor.ajay.app/api/skipSegments/5f6b0?'), true);
        assert.equal(url.includes(videoId), false);
        assert.equal(url.includes('userID'), false);
        assert.equal(url.includes('videoID'), false);

        const parsed = new URL(url);
        assert.deepEqual(JSON.parse(parsed.searchParams.get('categories')), helpers.API_CATEGORIES);
        assert.deepEqual(JSON.parse(parsed.searchParams.get('actionTypes')), helpers.API_ACTION_TYPES);
    });

    it('keeps only segments for the requested video after a hash-prefix lookup', function () {
        const payload = [
            {
                videoID: 'aaaaaaaaaaa',
                segments: [{ segment: [1, 2], category: 'sponsor', UUID: 'other' }]
            },
            {
                videoID: 'dQw4w9WgXcQ',
                hash: '5f6b0b4e201f2a7e66927abb5cadeec81624dcc8efe6644b78aa182213f653a2',
                segments: [
                    { segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'abc' },
                    { segment: [30, 35], category: 'intro', actionType: 'skip', UUID: 'def' }
                ]
            }
        ];

        const segments = helpers.segmentsForVideo(payload, 'dQw4w9WgXcQ');
        assert.equal(segments.length, 2);
        assert.equal(segments[0].UUID, 'abc');
        assert.equal(segments[1].category, 'intro');
        assert.deepEqual(helpers.segmentsForVideo(payload, 'missingvide'), []);
        assert.deepEqual(helpers.segmentsForVideo(null, 'dQw4w9WgXcQ'), []);
    });

    it('defaults the master switch off, skips sponsors when enabled, and honors per-category actions', function () {
        assert.equal(helpers.getCategoryAction({}, 'sponsor'), 'skip');
        assert.equal(helpers.getCategoryAction({}, 'intro'), 'off');
        assert.equal(helpers.getCategoryAction({ sbIntro: 'mute' }, 'intro'), 'mute');
        assert.equal(helpers.getCategoryAction({ sbSponsor: 'show' }, 'sponsor'), 'show');
        assert.equal(helpers.getCategoryAction({ sbFiller: 'off' }, 'filler'), 'off');
        assert.deepEqual(helpers.enabledCategories({}), ['sponsor']);
        assert.deepEqual(helpers.enabledCategories({ sbSponsor: 'off', sbOutro: 'show' }), ['outro']);
    });

    it('filters segments by the user action and finds skip/mute windows', function () {
        const decorated = helpers.decorateSegments([
            { start: 10, end: 20, category: 'sponsor', actionType: 'skip', UUID: 's1' },
            { start: 30, end: 40, category: 'intro', actionType: 'skip', UUID: 's2' },
            { start: 50, end: 55, category: 'filler', actionType: 'mute', UUID: 's3' }
        ], { sbSponsor: 'skip', sbIntro: 'show', sbFiller: 'mute' });

        assert.equal(decorated.length, 3);
        const skip = helpers.findActiveSegment(decorated, 12, function (segment) { return segment.userAction == 'skip'; });
        assert.equal(skip.UUID, 's1');
        assert.equal(helpers.skipTarget(skip), 20);

        const showOnly = helpers.findActiveSegment(decorated, 32, function (segment) { return segment.userAction == 'skip'; });
        assert.equal(showOnly, undefined);

        const mute = helpers.findActiveSegment(decorated, 51, function (segment) { return segment.userAction == 'mute'; });
        assert.equal(mute.UUID, 's3');
        assert.equal(helpers.findActiveSegment(decorated, 21, function (segment) { return segment.userAction == 'skip'; }), undefined);
    });

    it('keeps SponsorBlock logic in its own tweak file', function () {
        const src = readSrc('tweaks/sponsorblock.js');
        assert.equal(src.includes('sponsor.ajay.app/api/skipSegments/'), true);
        assert.equal(src.includes('videoID='), false);
    });
});

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const helpers = require('../src/tweaks/return-youtube-dislike.js');
const { readSrc } = require('./helpers/community');

describe('Return YouTube Dislike helpers', function () {
    it('builds a votes URL that sends only the video ID', function () {
        const url = helpers.buildVotesUrl('kxOuG8jMIgI');
        assert.equal(url, 'https://returnyoutubedislikeapi.com/votes?videoId=kxOuG8jMIgI');
        const parsed = new URL(url);
        assert.deepEqual([...parsed.searchParams.keys()], ['videoId']);
        assert.equal(parsed.searchParams.get('videoId'), 'kxOuG8jMIgI');
    });

    it('accepts standard YouTube IDs and rejects malformed ones', function () {
        assert.equal(helpers.isVideoId('kxOuG8jMIgI'), true);
        assert.equal(helpers.isVideoId('short'), false);
        assert.equal(helpers.isVideoId(''), false);
        assert.equal(helpers.isVideoId(null), false);
    });

    it('parses dislike counts and formats them for the button', function () {
        assert.deepEqual(helpers.parseVotes({ id: 'kxOuG8jMIgI', dislikes: 579721, likes: 31885 }), {
            id: 'kxOuG8jMIgI',
            dislikes: 579721,
            likes: 31885,
            deleted: false
        });
        assert.equal(helpers.parseVotes({ likes: 1 }), null);
        assert.equal(helpers.parseVotes(null), null);

        assert.equal(helpers.formatDislikeCount(0), '0');
        assert.equal(helpers.formatDislikeCount(999), '999');
        assert.equal(helpers.formatDislikeCount(1000), '1K');
        assert.equal(helpers.formatDislikeCount(12500), '12.5K');
        assert.equal(helpers.formatDislikeCount(579721), '580K');
        assert.equal(helpers.formatDislikeCount(1500000), '1.5M');
        assert.equal(helpers.formatDislikeCount(-1), '');
    });

    it('keeps Return YouTube Dislike logic in its own tweak file', function () {
        const src = readSrc('tweaks/return-youtube-dislike.js');
        assert.equal(src.includes('https://returnyoutubedislikeapi.com/votes?videoId='), true);
    });
});

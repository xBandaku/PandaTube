const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

describe('community features stay idle while disabled', function () {
    let context;
    let fetchCalls;

    before(function () {
        const dom = new JSDOM('<!doctype html><html><body><video class="html5-main-video"></video></body></html>', {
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
                return [];
            },
            getWatchVideoId: function () { return 'dQw4w9WgXcQ'; }
        };
        context.location = dom.window.location;
        context.crypto = global.crypto;
        context.TextEncoder = TextEncoder;

        for (const file of ['src/tweaks/sponsorblock.js', 'src/tweaks/return-youtube-dislike.js']) {
            vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
        }
    });

    it('does not register network work when both options are off', async function () {
        for (const tweak of context.ytTweaks.tweaks) tweak({});
        await new Promise(function (resolve) { setTimeout(resolve, 20); });
        assert.equal(fetchCalls.length, 0);
        assert.equal(context.ytTweaks.sponsorBlock, undefined);
        assert.equal(context.ytTweaks.returnYoutubeDislike, undefined);
    });
});

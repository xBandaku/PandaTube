const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { createDom, createYtTweaks, loadCommunityTweaks, wait } = require('./helpers/community');

describe('community features stay idle while disabled', function () {
    let context;
    let fetchCalls;

    before(function () {
        const dom = createDom('<!doctype html><html><body><video class="html5-main-video"></video></body></html>');
        const setup = createYtTweaks();
        fetchCalls = setup.fetchCalls;
        context = dom.getInternalVMContext();
        context.ytTweaks = setup.ytTweaks;
        loadCommunityTweaks(dom, { context });
    });

    it('does not register network work when both options are off', async function () {
        for (const tweak of context.ytTweaks.tweaks) tweak({});
        await wait(20);
        assert.equal(fetchCalls.length, 0);
        assert.equal(context.ytTweaks.sponsorBlock, undefined);
        assert.equal(context.ytTweaks.returnYoutubeDislike, undefined);
    });
});

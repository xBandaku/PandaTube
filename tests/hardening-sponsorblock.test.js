const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { startSponsorBlock } = require('./helpers/hardening');

describe('SponsorBlock playback against a simulated HTMLMediaElement', function () {
    it('skips past a sponsor segment when playback enters it', async function () {
        const env = await startSponsorBlock({
            settings: { sponsorBlock: true, sbSponsor: 'skip' },
            segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'skip-1' }]
        });

        await env.media.playUntil(9.5);
        assert.equal(env.media.currentTime < 10, true);

        await env.media.playUntil(10.25);
        assert.equal(env.media.currentTime, 20);
        assert.equal(env.media.muted, false);
    });

    it('mutes during a mute segment and unmutes after it ends', async function () {
        const env = await startSponsorBlock({
            settings: { sponsorBlock: true, sbSponsor: 'mute' },
            segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'mute-1' }]
        });

        env.media.setMuted(false);
        await env.media.playUntil(9.5);
        assert.equal(env.media.muted, false);

        await env.media.playUntil(12);
        assert.equal(env.media.currentTime, 12);
        assert.equal(env.media.muted, true);

        await env.media.playUntil(20.5);
        assert.equal(env.media.currentTime >= 20, true);
        assert.equal(env.media.muted, false);
    });

    it('does not seek when the category action is show-only', async function () {
        const env = await startSponsorBlock({
            settings: { sponsorBlock: true, sbSponsor: 'show' },
            segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'show-1' }]
        });

        await env.media.playUntil(15);
        assert.equal(env.media.currentTime, 15);
        assert.equal(env.dom.window.document.querySelectorAll('.yttw-sb-marker').length, 1);
    });

    it('lets a user seek back into a skipped segment without jumping forward again', async function () {
        const env = await startSponsorBlock({
            settings: { sponsorBlock: true, sbSponsor: 'skip' },
            segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'skip-1' }]
        });

        await env.media.playUntil(10.25);
        assert.equal(env.media.currentTime, 20);

        env.media.seekTo(12);
        assert.equal(env.media.currentTime, 12);

        await env.media.playUntil(14);
        assert.equal(env.media.currentTime, 14);
    });

    it('jumps to a highlight once and then lets playback continue past it', async function () {
        const env = await startSponsorBlock({
            settings: { sponsorBlock: true, sbSponsor: 'off', sbPoiHighlight: 'skip' },
            segments: [{ segment: [10, 10], category: 'poi_highlight', actionType: 'poi', UUID: 'poi-1' }]
        });

        await env.media.playUntil(9.9, 0.1);
        await env.media.playUntil(10.25, 0.35);
        assert.equal(env.media.seeks.includes(10), true);

        const seeksAfterJump = env.media.seeks.length;
        await env.media.playUntil(10.6);
        assert.equal(env.media.currentTime, 10.6);
        assert.equal(env.media.seeks.length, seeksAfterJump);
    });

    it('skips again after the user rewinds to before the segment and plays forward', async function () {
        const env = await startSponsorBlock({
            settings: { sponsorBlock: true, sbSponsor: 'skip' },
            segments: [{ segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'skip-1' }]
        });

        await env.media.playUntil(10.25);
        assert.equal(env.media.currentTime, 20);

        env.media.seekTo(4);
        assert.equal(env.media.currentTime, 4);

        await env.media.playUntil(10.25);
        assert.equal(env.media.currentTime, 20);
    });
});

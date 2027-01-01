const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const dearrow = require('../src/tweaks/dearrow.js');
const api = require('../src/community-api.js');
const { createDom, createYtTweaks, readSrc, wait } = require('./helpers/community');

const VIDEO = 'eVf7NLBj0y0';
const OTHER = '1bdSR41wzLY';

function brandingPayload() {
    return {
        [VIDEO]: {
            titles: [{ title: 'AliExpress Crelander >Dual Screen Laptop Review', original: false, votes: 0, locked: false, UUID: 'a' }],
            thumbnails: [{ timestamp: 40.5, original: false, votes: 0, locked: false, UUID: 'b' }],
            randomTime: 0.5,
            videoDuration: 980
        },
        [OTHER]: {
            titles: [{ title: 'Original title wins', original: true, votes: 1, locked: true, UUID: 'c' }],
            thumbnails: [{ timestamp: null, original: true, votes: 1, locked: true, UUID: 'd' }],
            randomTime: 0.2,
            videoDuration: null
        }
    };
}

describe('DeArrow helpers', function () {
    it('builds a 4-character hash-prefix branding URL without the raw video ID', async function () {
        const prefix = await dearrow.hashPrefix(VIDEO);
        assert.equal(prefix.length, 4);
        assert.match(prefix, /^[0-9a-f]{4}$/);
        const url = dearrow.buildBrandingUrl(prefix);
        assert.equal(url, 'https://sponsor.ajay.app/api/branding/' + prefix);
        assert.equal(url.includes(VIDEO), false);
        assert.equal(api.isAllowedCommunityUrl(url), true);
    });

    it('rejects branding lookups that are not a bare 4-character prefix', function () {
        assert.equal(api.isAllowedCommunityUrl('https://sponsor.ajay.app/api/branding?videoID=' + VIDEO), false);
        assert.equal(api.isAllowedCommunityUrl('https://sponsor.ajay.app/api/branding/ba9'), false);
        assert.equal(api.isAllowedCommunityUrl('https://sponsor.ajay.app/api/branding/ba955'), false);
        assert.equal(api.isAllowedCommunityUrl('https://sponsor.ajay.app/api/branding/ba95?returnUserID=true'), false);
        assert.equal(api.isAllowedCommunityUrl('http://sponsor.ajay.app/api/branding/ba95'), false);
    });

    it('reads video IDs from watch, shorts, and live links only', function () {
        assert.equal(dearrow.videoIdFromHref('/watch?v=' + VIDEO), VIDEO);
        assert.equal(dearrow.videoIdFromHref('https://www.youtube.com/shorts/' + VIDEO), VIDEO);
        assert.equal(dearrow.videoIdFromHref('/live/' + VIDEO + '?feature=share'), VIDEO);
        assert.equal(dearrow.videoIdFromHref('/@LinusTechTips'), null);
        assert.equal(dearrow.videoIdFromHref('https://example.com/watch?v=' + VIDEO), null);
        assert.equal(dearrow.videoIdFromHref('/watch?v=short'), null);
    });

    it('removes formatter markers from titles', function () {
        assert.equal(dearrow.formatTitle('Big Walk with >Kryoz, >Jericho, & >Flom'), 'Big Walk with Kryoz, Jericho, & Flom');
        assert.equal(dearrow.formatTitle('>"A Minecraft Movie" cast'), '"A Minecraft Movie" cast');
        assert.equal(dearrow.formatTitle('a > b'), 'a > b');
    });

    it('uses the first trusted title and skips original or untrusted titles', function () {
        const payload = brandingPayload();
        assert.equal(dearrow.pickTitle(dearrow.brandingForVideo(payload, VIDEO)), 'AliExpress Crelander Dual Screen Laptop Review');
        assert.equal(dearrow.pickTitle(dearrow.brandingForVideo(payload, OTHER)), null);
        assert.equal(dearrow.pickTitle({ titles: [{ title: 'Downvoted', original: false, votes: -1, locked: false }] }), null);
        assert.equal(dearrow.pickTitle({ titles: [{ title: 'Locked', original: false, votes: -2, locked: true }] }), 'Locked');
        assert.equal(dearrow.pickTitle({ titles: [] }), null);
        assert.equal(dearrow.pickTitle(null), null);
        assert.equal(dearrow.brandingForVideo(payload, 'dQw4w9WgXcQ'), null);
    });

    it('uses the first trusted thumbnail timestamp only', function () {
        const payload = brandingPayload();
        assert.equal(dearrow.pickThumbnail(dearrow.brandingForVideo(payload, VIDEO)), 40.5);
        assert.equal(dearrow.pickThumbnail(dearrow.brandingForVideo(payload, OTHER)), null);
        assert.equal(dearrow.pickThumbnail({ thumbnails: [{ timestamp: 3, original: false, votes: -1, locked: false }] }), null);
        assert.equal(dearrow.pickThumbnail({ thumbnails: [] }), null);
    });

    it('builds generated thumbnail URLs with an i.ytimg.com fallback only', function () {
        const url = dearrow.buildThumbnailUrl(VIDEO, 40.5, 'https://i.ytimg.com/vi/' + VIDEO + '/hq720.jpg');
        const parsed = new URL(url);
        assert.equal(parsed.origin, 'https://dearrow-thumb.ajay.app');
        assert.equal(parsed.pathname, '/api/v1/getThumbnail');
        assert.equal(parsed.searchParams.get('videoID'), VIDEO);
        assert.equal(parsed.searchParams.get('time'), '40.5');
        assert.equal(parsed.searchParams.get('redirectUrl'), 'https://i.ytimg.com/vi/' + VIDEO + '/hq720.jpg');
        assert.equal(new URL(dearrow.buildThumbnailUrl(VIDEO, 1, 'https://example.com/x.jpg')).searchParams.has('redirectUrl'), false);
    });

    it('is wired into the manifest after SponsorBlock and allows the thumbnail host', function () {
        const manifest = JSON.parse(readSrc('manifest.json'));
        const scripts = manifest.content_scripts[0].js;
        assert.equal(scripts.indexOf('tweaks/dearrow.js'), scripts.indexOf('tweaks/sponsorblock.js') + 1);
        assert.equal(manifest.host_permissions.includes('https://dearrow-thumb.ajay.app/*'), true);
    });
});

function cardHtml(videoId, title) {
    return `<yt-lockup-view-model><div class="ytLockupViewModelHost">
      <a href="/watch?v=${videoId}" class="ytLockupViewModelContentImage"><yt-thumbnail-view-model><img src="https://i.ytimg.com/vi/${videoId}/hq720.jpg"></yt-thumbnail-view-model></a>
      <h3 title="${title}"><a href="/watch?v=${videoId}" class="ytLockupMetadataViewModelTitle"><span class="ytAttributedStringHost">${title}</span></a></h3>
    </div></yt-lockup-view-model>`;
}

async function startDeArrow(settings) {
    const html = `<!doctype html><html><body>
      <div id="grid">${cardHtml(VIDEO, 'Original laptop title')}${cardHtml(OTHER, 'Cicada 3301')}</div>
      <ytd-watch-metadata><h1><yt-formatted-string>Original laptop title</yt-formatted-string></h1></ytd-watch-metadata>
    </body></html>`;
    const dom = createDom(html, 'https://www.youtube.com/watch?v=' + VIDEO);
    const setup = createYtTweaks(function (url) {
        if (url.includes('/api/branding/')) return brandingPayload();
        return [];
    });
    const context = dom.getInternalVMContext();
    context.ytTweaks = setup.ytTweaks;
    context.ytTweaks.getWatchVideoId = function () { return new URL(dom.window.location.href).searchParams.get('v'); };
    context.TextEncoder = TextEncoder;
    context.MutationObserver = dom.window.MutationObserver;
    Object.defineProperty(context, 'crypto', { configurable: true, value: global.crypto });
    vm.runInContext(readSrc('tweaks/dearrow.js'), context);
    for (const tweak of context.ytTweaks.tweaks) tweak(settings);
    await wait(250);
    return { dom, document: dom.window.document, fetchCalls: setup.fetchCalls, context };
}

function titles(document) {
    return [...document.querySelectorAll('a.ytLockupMetadataViewModelTitle span')].map(function (el) { return el.textContent; });
}

describe('DeArrow on a simulated YouTube page', function () {
    it('does nothing while the option is off', async function () {
        const env = await startDeArrow({});
        assert.equal(env.fetchCalls.length, 0);
        assert.deepEqual(titles(env.document), ['Original laptop title', 'Cicada 3301']);
        assert.equal(env.context.ytTweaks.deArrow, undefined);
    });

    it('replaces titles and thumbnails when community data exists', async function () {
        const env = await startDeArrow({ dearrow: true });
        assert.equal(env.fetchCalls.length > 0, true);
        assert.equal(env.fetchCalls.every(function (url) { return url.includes('/api/branding/') && !url.includes(VIDEO); }), true);
        assert.deepEqual(titles(env.document), ['AliExpress Crelander Dual Screen Laptop Review', 'Cicada 3301']);
        assert.equal(env.document.querySelector('ytd-watch-metadata h1').textContent, 'AliExpress Crelander Dual Screen Laptop Review');
        const images = [...env.document.querySelectorAll('yt-thumbnail-view-model img')];
        assert.equal(images[0].getAttribute('src').startsWith('https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=' + VIDEO + '&time=40.5'), true);
        assert.equal(images[1].getAttribute('src'), 'https://i.ytimg.com/vi/' + OTHER + '/hq720.jpg');
    });

    it('leaves thumbnails alone when only titles are enabled', async function () {
        const env = await startDeArrow({ dearrow: true, dearrowThumbnails: false });
        assert.deepEqual(titles(env.document), ['AliExpress Crelander Dual Screen Laptop Review', 'Cicada 3301']);
        const images = [...env.document.querySelectorAll('yt-thumbnail-view-model img')];
        assert.equal(images[0].getAttribute('src'), 'https://i.ytimg.com/vi/' + VIDEO + '/hq720.jpg');
    });

    it('leaves titles alone when only thumbnails are enabled', async function () {
        const env = await startDeArrow({ dearrow: true, dearrowTitles: false });
        assert.deepEqual(titles(env.document), ['Original laptop title', 'Cicada 3301']);
        const images = [...env.document.querySelectorAll('yt-thumbnail-view-model img')];
        assert.equal(images[0].getAttribute('src').includes('dearrow-thumb.ajay.app'), true);
    });

    it('applies replacements to cards added later and restores originals when turned off', async function () {
        const env = await startDeArrow({ dearrow: true });
        const grid = env.document.getElementById('grid');
        grid.insertAdjacentHTML('beforeend', cardHtml(VIDEO, 'Original laptop title'));
        await wait(400);
        assert.deepEqual(titles(env.document), [
            'AliExpress Crelander Dual Screen Laptop Review',
            'Cicada 3301',
            'AliExpress Crelander Dual Screen Laptop Review'
        ]);

        env.context.ytTweaks.deArrow.storageChanged();
        assert.deepEqual(titles(env.document), ['Original laptop title', 'Cicada 3301', 'Original laptop title']);
        assert.equal(env.document.querySelector('ytd-watch-metadata h1').textContent, 'Original laptop title');
        const images = [...env.document.querySelectorAll('yt-thumbnail-view-model img')];
        assert.equal(images.every(function (img) { return img.getAttribute('src').startsWith('https://i.ytimg.com/'); }), true);
        assert.equal(env.document.querySelector('h3').getAttribute('title'), 'Original laptop title');
    });
});

async function startDelayedDeArrow(delayMs) {
    // The first card has no community data, so finishing its lookup changes nothing in the DOM.
    const html = `<!doctype html><html><body>
      <div id="grid">${cardHtml('dQw4w9WgXcQ', 'No community data')}</div>
    </body></html>`;
    const dom = createDom(html, 'https://www.youtube.com/results?search_query=laptop');
    const setup = createYtTweaks(async function (url) {
        await wait(delayMs);
        if (url.includes('/api/branding/')) return brandingPayload();
        return [];
    });
    const context = dom.getInternalVMContext();
    context.ytTweaks = setup.ytTweaks;
    context.TextEncoder = TextEncoder;
    context.MutationObserver = dom.window.MutationObserver;
    Object.defineProperty(context, 'crypto', { configurable: true, value: global.crypto });
    vm.runInContext(readSrc('tweaks/dearrow.js'), context);
    for (const tweak of context.ytTweaks.tweaks) tweak({ dearrow: true });
    return { dom, document: dom.window.document, context };
}

describe('DeArrow while a branding lookup is pending', function () {
    it('still replaces cards added while a lookup is in flight', async function () {
        const env = await startDelayedDeArrow(500);
        await wait(200);
        env.document.getElementById('grid').insertAdjacentHTML('beforeend', cardHtml(VIDEO, 'Original laptop title'));
        await wait(1800);
        assert.deepEqual(titles(env.document), [
            'No community data',
            'AliExpress Crelander Dual Screen Laptop Review'
        ]);
    });

    it('does not apply a stale result when a card is reused for another video', async function () {
        const env = await startDelayedDeArrow(500);
        await wait(200);
        const card = env.document.querySelector('yt-lockup-view-model');
        for (const link of card.querySelectorAll('a[href]')) link.setAttribute('href', '/watch?v=' + OTHER);
        card.querySelector('a.ytLockupMetadataViewModelTitle span').textContent = 'Cicada 3301';
        await wait(1800);
        assert.deepEqual(titles(env.document), ['Cicada 3301']);
        const img = card.querySelector('yt-thumbnail-view-model img');
        assert.equal(img.getAttribute('src').includes('dearrow-thumb.ajay.app'), false);
    });
});

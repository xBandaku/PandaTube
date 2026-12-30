const test = require('node:test');
const assert = require('node:assert/strict');
const { applyTweak, readSrc } = require('./helpers/cleanup');

test('hide Shorts everywhere is off unless the new option is enabled', () => {
    const ytTweaks = applyTweak('tweaks/cleanup-hide-shorts.js', {});
    assert.equal(ytTweaks.sheet.textContent, '');
});

test('hide Shorts everywhere covers feeds, search, sidebar, channel tabs, and shelves', () => {
    const css = applyTweak('tweaks/cleanup-hide-shorts.js', { hideShortsEverywhere: true }).sheet.textContent;

    for (const selector of [
        'ytd-rich-section-renderer:has([is-shorts])',
        'ytd-reel-shelf-renderer',
        'ytd-rich-item-renderer:has([href*="/shorts/"])',
        'ytd-video-renderer:has([href*="/shorts/"])',
        'ytd-guide-entry-renderer:has(a[href^="/shorts"])',
        'ytd-mini-guide-entry-renderer:has(a[href^="/shorts"])',
        '[page-subtype="channels"] yt-tab-shape[tab-title="Shorts"]',
        'ytd-rich-grid-renderer[is-shorts-grid]'
    ]) {
        assert.equal(css.includes(selector), true, `missing selector: ${selector}`);
    }
});

test('existing homepage hide Shorts option still works and now hides individual Shorts', () => {
    const off = applyTweak('tweaks/homepage.js', {});
    assert.equal(off.sheet.textContent.includes('/shorts/'), false);

    const on = applyTweak('tweaks/homepage.js', { hideShorts: true }).sheet.textContent;
    assert.equal(on.includes('[page-subtype="home"] ytd-rich-section-renderer:has([is-shorts])'), true);
    assert.equal(on.includes('[page-subtype="home"] ytd-rich-item-renderer:has([href*="/shorts/"])'), true);
});

test('existing subscriptions hide Shorts option still works and now hides individual Shorts', () => {
    const on = applyTweak('tweaks/subscriptions-page.js', { hideShorts2: true }).sheet.textContent;
    assert.equal(on.includes('[page-subtype="subscriptions"] ytd-reel-shelf-renderer'), true);
    assert.equal(on.includes('[page-subtype="subscriptions"] ytd-rich-item-renderer:has([href*="/shorts/"])'), true);
});

test('existing search hide Shorts option still works and covers newer Shorts lockups', () => {
    const on = applyTweak('tweaks/search-page.js', { hideShorts5: true }).sheet.textContent;
    assert.equal(on.includes('ytd-search ytd-reel-shelf-renderer'), true);
    assert.equal(on.includes('ytm-shorts-lockup-view-model'), true);
});

test('existing channel hide Shorts option now also hides the Shorts tab and Shorts shelves', () => {
    const on = applyTweak('tweaks/channel-page.js', { hideShorts3: true }).sheet.textContent;
    assert.equal(on.includes('[page-subtype="channels"] ytd-reel-shelf-renderer'), true);
    assert.equal(on.includes('[page-subtype="channels"] yt-tab-shape[tab-title="Shorts"]'), true);
    assert.equal(on.includes('ytd-rich-grid-renderer[is-shorts-grid]'), true);
});

test('existing watch page hide Shorts option now also hides Shorts recommendations', () => {
    const on = applyTweak('tweaks/watch-page.js', { hideShorts4: true }).sheet.textContent;
    assert.equal(on.includes('ytd-watch-flexy ytd-reel-shelf-renderer'), true);
    assert.equal(on.includes('ytd-watch-flexy yt-lockup-view-model:has([href*="/shorts/"])'), true);
});

test('existing sidebar hide Shorts button also hides guide entries that link to /shorts', () => {
    const on = applyTweak('tweaks/left-sidebar.js', { hideShortsButton: true }).sheet.textContent;
    assert.equal(on.includes('ytd-guide-entry-renderer:has(a[href^="/shorts"])'), true);
    assert.equal(on.includes('ytd-mini-guide-entry-renderer:has(a[href^="/shorts"])'), true);
});

test('existing hide Shorts storage keys are unchanged', () => {
    const homepage = readSrc('options/tabs/homepage.html');
    const subscriptions = readSrc('options/tabs/subscriptions-page.html');
    const channel = readSrc('options/tabs/channel-page.html');
    const watch = readSrc('options/tabs/watch-page.html');
    const search = readSrc('options/tabs/search-page.html');
    const sidebar = readSrc('options/tabs/left-sidebar.html');

    assert.equal(homepage.includes('id="hideShorts"'), true);
    assert.equal(subscriptions.includes('id="hideShorts2"'), true);
    assert.equal(channel.includes('id="hideShorts3"'), true);
    assert.equal(watch.includes('id="hideShorts4"'), true);
    assert.equal(search.includes('id="hideShorts5"'), true);
    assert.equal(sidebar.includes('id="hideShortsButton"'), true);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCssTweak, readSrc } = require('./helpers/watch-progress');

const FEEDS = [
    { file: 'homepage.js', hide: 'hideWatchVideos', dim: 'dimWatchVideos', opacity: 'watchVideoOpacity', scope: '[page-subtype=home]' },
    { file: 'subscriptions-page.js', hide: 'hideWatchVideos2', dim: 'dimWatchVideos2', opacity: 'watchVideoOpacity2', scope: '[page-subtype=subscriptions]' },
    { file: 'search-page.js', hide: 'hideWatchVideos4', dim: 'dimWatchVideos4', opacity: 'watchVideoOpacity4', scope: 'ytd-video-renderer[is-search]' },
    { file: 'watch-page.js', hide: 'hideWatchVideos3', dim: 'dimWatchVideos3', opacity: 'watchVideoOpacity3', scope: 'ytd-watch-flexy' }
];

test('existing hide and dim watched-video keys stay off by default', () => {
    for (const feed of FEEDS) {
        const tweaks = loadCssTweak(feed.file, {});
        assert.equal(tweaks.sheet.textContent.includes('Progress'), false, feed.file);
    }

    const homepage = readSrc('options/tabs/homepage.html');
    const subscriptions = readSrc('options/tabs/subscriptions-page.html');
    const search = readSrc('options/tabs/search-page.html');
    const watch = readSrc('options/tabs/watch-page.html');
    for (const html of [homepage, subscriptions, search, watch]) {
        assert.equal(html.includes('value="90-100%"'), true);
        assert.match(html, /<li value data-text="off"><\/li>/);
    }
});

test('per-feed hide uses the existing 90 percent progress-bar selectors', () => {
    for (const feed of FEEDS) {
        const tweaks = loadCssTweak(feed.file, { [feed.hide]: '90-100%' });
        const css = tweaks.sheet.textContent;
        assert.equal(css.includes(feed.scope), true, feed.file);
        assert.equal(css.includes('[class*="Progress"]'), true, feed.file);
        assert.equal(css.includes('[style^="width: 9"]:not([style^="width: 9%"])'), true, feed.file);
        assert.equal(css.includes('display: none !important'), true, feed.file);
        assert.equal(css.includes('[style^="width: 8"]'), false, feed.file);
    }
});

test('per-feed dim keeps watched cards visible at the configured opacity', () => {
    for (const feed of FEEDS) {
        const tweaks = loadCssTweak(feed.file, {
            [feed.dim]: '90-100%',
            [feed.opacity]: 0.45
        });
        const css = tweaks.sheet.textContent;
        assert.equal(css.includes('opacity: 0.45'), true, feed.file);
        assert.equal(css.includes('[class*="Progress"]'), true, feed.file);
        assert.equal(css.includes('display: none !important') && css.includes(feed.scope) && css.includes('90'), false);
    }
});

test('existing watched-video storage keys are unchanged', () => {
    const keys = [
        'hideWatchVideos', 'dimWatchVideos', 'watchVideoOpacity',
        'hideWatchVideos2', 'dimWatchVideos2', 'watchVideoOpacity2',
        'hideWatchVideos3', 'dimWatchVideos3', 'watchVideoOpacity3',
        'hideWatchVideos4', 'dimWatchVideos4', 'watchVideoOpacity4'
    ];
    const sources = [
        readSrc('options/tabs/homepage.html'),
        readSrc('options/tabs/subscriptions-page.html'),
        readSrc('options/tabs/watch-page.html'),
        readSrc('options/tabs/search-page.html'),
        readSrc('tweaks/homepage.js'),
        readSrc('tweaks/subscriptions-page.js'),
        readSrc('tweaks/watch-page.js'),
        readSrc('tweaks/search-page.js')
    ].join('\n');

    for (const key of keys) {
        assert.equal(sources.includes(key), true, key);
    }
});

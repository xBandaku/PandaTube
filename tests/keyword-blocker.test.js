const test = require('node:test');
const assert = require('node:assert/strict');
const { applyTweak, createDom, waitForScan } = require('./helpers/cleanup');

function feedHtml() {
    return `<!DOCTYPE html><html><body>
      <ytd-rich-item-renderer id="keep">
        <a id="video-title" href="/watch?v=keep" title="A calm piano tutorial">A calm piano tutorial</a>
      </ytd-rich-item-renderer>
      <ytd-video-renderer id="hide-search">
        <a id="video-title" href="/watch?v=hide1" title="INSANE prank compilation">INSANE prank compilation</a>
      </ytd-video-renderer>
      <yt-lockup-view-model id="hide-rec">
        <a class="ytLockupMetadataViewModelTitle" href="/watch?v=hide2" title="Weekly news recap">Weekly news recap</a>
      </yt-lockup-view-model>
    </body></html>`;
}

test('keyword blocker stays off by default', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-keyword-blocker.js', {
        blockedKeywords: ['prank']
    }, env);
    await waitForScan();
    assert.equal(ytTweaks.keywordBlocker, undefined);
    assert.equal(env.document.getElementById('hide-search').classList.contains('yttw-keyword-blocked'), false);
});

test('keyword blocker hides matching titles in feeds, search, and recommendations', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-keyword-blocker.js', {
        keywordBlocker: true,
        blockedKeywords: ['Prank', 'news']
    }, env);
    await waitForScan();

    assert.equal(env.document.getElementById('keep').classList.contains('yttw-keyword-blocked'), false);
    assert.equal(env.document.getElementById('hide-search').classList.contains('yttw-keyword-blocked'), true);
    assert.equal(env.document.getElementById('hide-rec').classList.contains('yttw-keyword-blocked'), true);
    assert.equal(ytTweaks.sheet.textContent.includes('.yttw-keyword-blocked'), true);
});

test('keyword matching is case-insensitive and ignores blank entries', () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-keyword-blocker.js', {
        keywordBlocker: true,
        blockedKeywords: ['  PRANK  ', '']
    }, env);

    assert.equal(ytTweaks.keywordBlocker.keywords.join(','), 'prank');
    assert.equal(ytTweaks.keywordBlocker.cardMatchesBlockedKeyword(env.document.getElementById('hide-search'), ['prank']), true);
    assert.equal(ytTweaks.keywordBlocker.cardMatchesBlockedKeyword(env.document.getElementById('keep'), ['prank']), false);
});

test('keyword blocker unhides videos when settings change', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-keyword-blocker.js', {
        keywordBlocker: true,
        blockedKeywords: ['prank']
    }, env);
    await waitForScan();
    assert.equal(env.document.getElementById('hide-search').classList.contains('yttw-keyword-blocked'), true);

    ytTweaks.keywordBlocker.storageChanged();
    assert.equal(env.document.getElementById('hide-search').classList.contains('yttw-keyword-blocked'), false);
});

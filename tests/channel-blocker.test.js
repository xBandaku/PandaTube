const test = require('node:test');
const assert = require('node:assert/strict');
const { applyTweak, createDom, waitForScan } = require('./helpers/cleanup');

function feedHtml() {
    return `<!DOCTYPE html><html><body>
      <ytd-rich-item-renderer id="keep">
        <a id="video-title" href="/watch?v=keep" title="Keep this video">Keep this video</a>
        <a href="/@AllowedChannel">Allowed Channel</a>
      </ytd-rich-item-renderer>
      <ytd-channel-renderer id="hide-channel-card">
        <a href="/@SpamChannel">Spam Channel</a>
      </ytd-channel-renderer>
      <ytd-rich-item-renderer id="hide-handle">
        <a id="video-title" href="/watch?v=hide1" title="Blocked by handle">Blocked by handle</a>
        <a href="/@SpamChannel">Spam Channel</a>
      </ytd-rich-item-renderer>
      <ytd-video-renderer id="hide-name">
        <a id="video-title" href="/watch?v=hide2" title="Blocked by name">Blocked by name</a>
        <ytd-channel-name><a href="/channel/UCabcdefghijklmnopqrstuv">Noise Channel</a></ytd-channel-name>
      </ytd-video-renderer>
      <yt-lockup-view-model id="hide-id">
        <a class="yt-lockup-metadata-view-model__title" href="/watch?v=hide3" title="Blocked by id">Blocked by id</a>
        <a href="/channel/UCblockedchannelid0001">Blocked Channel</a>
      </yt-lockup-view-model>
      <yt-lockup-view-model id="hide-watch-rec">
        <a class="ytLockupMetadataViewModelTitle" href="/watch?v=hide4" title="Blocked recommendation">Blocked recommendation</a>
        <div aria-label="Go to channel Spam Channel"></div>
        <span class="ytContentMetadataViewModelMetadataText">Spam Channel</span>
      </yt-lockup-view-model>
    </body></html>`;
}

test('channel blocker stays off by default', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-channel-blocker.js', {
        blockedChannels: ['SpamChannel']
    }, env);
    await waitForScan();
    assert.equal(ytTweaks.channelBlocker, undefined);
    assert.equal(env.document.getElementById('hide-handle').classList.contains('yttw-channel-blocked'), false);
});

test('channel blocker hides matching videos in feeds, search, and recommendations', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-channel-blocker.js', {
        channelBlocker: true,
        blockedChannels: ['@SpamChannel', 'Spam Channel', 'Noise Channel', 'https://www.youtube.com/channel/UCblockedchannelid0001']
    }, env);
    await waitForScan();

    assert.equal(env.document.getElementById('keep').classList.contains('yttw-channel-blocked'), false);
    assert.equal(env.document.getElementById('hide-handle').classList.contains('yttw-channel-blocked'), true);
    assert.equal(env.document.getElementById('hide-name').classList.contains('yttw-channel-blocked'), true);
    assert.equal(env.document.getElementById('hide-id').classList.contains('yttw-channel-blocked'), true);
    assert.equal(env.document.getElementById('hide-channel-card').classList.contains('yttw-channel-blocked'), true);
    assert.equal(env.document.getElementById('hide-watch-rec').classList.contains('yttw-channel-blocked'), true);
    assert.equal(ytTweaks.sheet.textContent.includes('.yttw-channel-blocked'), true);
});

test('channel blocker normalizes handles, URLs, and channel IDs', () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-channel-blocker.js', {
        channelBlocker: true,
        blockedChannels: ['placeholder']
    }, env);

    const normalize = ytTweaks.channelBlocker.normalizeBlockedChannel;
    assert.equal(normalize('@SpamChannel'), 'spamchannel');
    assert.equal(normalize('https://www.youtube.com/@SpamChannel'), 'spamchannel');
    assert.equal(normalize('youtube.com/channel/UCblockedchannelid0001'), 'ucblockedchannelid0001');
    assert.equal(normalize('  Noise Channel  '), 'noise channel');
});

test('channel blocker unhides videos when settings change', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyTweak('tweaks/cleanup-channel-blocker.js', {
        channelBlocker: true,
        blockedChannels: ['SpamChannel']
    }, env);
    await waitForScan();
    assert.equal(env.document.getElementById('hide-handle').classList.contains('yttw-channel-blocked'), true);

    ytTweaks.channelBlocker.storageChanged();
    assert.equal(env.document.getElementById('hide-handle').classList.contains('yttw-channel-blocked'), false);
});

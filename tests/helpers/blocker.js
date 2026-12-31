const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const keywordMatch = require('../../src/keyword-match.js');
const { applyTweak, createDom, waitForScan, readSrc, SRC } = require('./cleanup');

function applyKeywordBlocker(settings, env) {
    return applyTweak('tweaks/cleanup-keyword-blocker.js', settings, {
        ...env,
        pandaTubeKeywordMatch: keywordMatch
    });
}

function applyChannelBlocker(settings, env) {
    const ytTweaks = applyTweak('tweaks/cleanup-channel-blocker.js', settings, env);
    if (ytTweaks.getMessage == null) {
        ytTweaks.getMessage = async key => key;
    }
    return ytTweaks;
}

function feedHtml() {
    return `<!DOCTYPE html><html><body>
      <ytd-rich-item-renderer id="keep">
        <a id="video-title" href="/watch?v=keep" title="A calm piano tutorial">A calm piano tutorial</a>
        <a href="/@AllowedChannel">Allowed Channel</a>
      </ytd-rich-item-renderer>
      <ytd-video-renderer id="hide-search">
        <a id="video-title" href="/watch?v=hide1" title="INSANE prank compilation">INSANE prank compilation</a>
        <a href="/@SpamChannel">Spam Channel</a>
      </ytd-video-renderer>
      <yt-lockup-view-model id="hide-rec">
        <a class="ytLockupMetadataViewModelTitle" href="/watch?v=hide2" title="Weekly news recap">Weekly news recap</a>
        <a href="/channel/UCblockedchannelid0001">Blocked Channel</a>
      </yt-lockup-view-model>
      <ytd-rich-item-renderer id="cat-title">
        <a id="video-title" href="/watch?v=cat" title="Cat videos">Cat videos</a>
        <a href="/@CatChannel">Cat Channel</a>
      </ytd-rich-item-renderer>
      <ytd-rich-item-renderer id="scatter">
        <a id="video-title" href="/watch?v=scatter" title="Scatter plot tips">Scatter plot tips</a>
        <a href="/@PlotChannel">Plot Channel</a>
      </ytd-rich-item-renderer>
    </body></html>`;
}

function loadBackground(chromeMock) {
    const context = {
        chrome: chromeMock,
        console
    };
    vm.runInNewContext(readSrc('background.js'), context);
    return context;
}

function loadBridge(env, chromeMock) {
    const context = {
        chrome: chromeMock,
        document: env.document,
        CustomEvent: env.window.CustomEvent,
        pandaTubeKeywordMatch: keywordMatch,
        console
    };
    context.globalThis = context;
    vm.runInNewContext(readSrc('blocker-bridge.js'), context);
    return context;
}

function localeMessages(locale) {
    return JSON.parse(fs.readFileSync(path.join(SRC, '_locales', locale, 'messages.json'), 'utf8'));
}

module.exports = {
    keywordMatch,
    applyKeywordBlocker,
    applyChannelBlocker,
    createDom,
    waitForScan,
    feedHtml,
    loadBackground,
    loadBridge,
    localeMessages,
    readSrc
};

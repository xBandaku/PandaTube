const test = require('node:test');
const assert = require('node:assert/strict');
const {
    applyChannelBlocker,
    createDom,
    waitForScan,
    feedHtml,
    loadBackground,
    loadBridge,
    localeMessages,
    readSrc
} = require('./helpers/blocker');

test('hover and context menu options stay off by default', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyChannelBlocker({
        channelBlocker: true,
        blockedChannels: ['SpamChannel']
    }, env);
    await waitForScan();

    assert.equal(ytTweaks.channelBlocker.hoverEnabled, false);
    assert.equal(ytTweaks.channelBlocker.contextEnabled, false);
    assert.equal(env.document.querySelector('.yttw-block-channel-btn'), null);

    const html = readSrc('options/tabs/cleanup.html');
    assert.equal(html.includes('id="channelBlockerHoverButton"'), true);
    assert.equal(html.includes('id="channelBlockerContextMenu"'), true);
    assert.equal(html.includes('checked'), false);
});

test('hover button blocks a channel, shows confirmation, and can undo', async () => {
    const env = createDom(feedHtml());
    const saved = [];
    env.document.addEventListener('yttwSaveSetting', event => saved.push(event.detail));

    const ytTweaks = applyChannelBlocker({
        channelBlocker: true,
        channelBlockerHoverButton: true,
        blockedChannels: []
    }, env);
    ytTweaks.getMessage = async key => ({
        block_this_channel: 'Block this channel',
        channel_blocked_feedback: 'Blocked $CHANNEL$',
        undo: 'Undo'
    }[key] || key);
    await waitForScan();

    const card = env.document.getElementById('hide-search');
    const button = card.querySelector('.yttw-block-channel-btn');
    assert.equal(Boolean(button), true);
    button.click();
    await waitForScan();

    assert.equal(saved.length >= 1, true);
    assert.equal(saved[0].channelBlocker, true);
    assert.equal(saved[0].blockedChannels.some(entry => String(entry).includes('SpamChannel')), true);
    assert.equal(card.classList.contains('yttw-channel-blocked'), true);

    const toast = env.document.querySelector('.yttw-block-channel-toast');
    assert.equal(Boolean(toast), true);
    assert.match(toast.textContent, /Blocked/);
    toast.querySelector('button').click();
    assert.equal(saved.at(-1).blockedChannels.length, 0);
    assert.equal(card.classList.contains('yttw-channel-blocked'), false);
});

test('context menu reads the card under the pointer and blocks that channel', async () => {
    const env = createDom(feedHtml());
    const saved = [];
    env.document.addEventListener('yttwSaveSetting', event => saved.push(event.detail));

    applyChannelBlocker({
        channelBlockerContextMenu: true,
        blockedChannels: []
    }, env);
    await waitForScan();

    const card = env.document.getElementById('hide-rec');
    card.dispatchEvent(new env.window.MouseEvent('contextmenu', { bubbles: true }));
    env.document.dispatchEvent(new env.window.CustomEvent('yttwBlockContextChannel'));
    await waitForScan();

    assert.equal(saved[0].blockedChannels.some(entry => String(entry).includes('UCblockedchannelid0001')), true);
    assert.equal(Boolean(env.document.querySelector('.yttw-block-channel-toast')), true);
});

test('background context menu is created only when the option is on', async () => {
    const created = [];
    let stored = {};
    const chromeMock = {
        runtime: {
            onInstalled: { addListener() { } },
            onStartup: { addListener() { } }
        },
        storage: {
            local: {
                async get() { return stored; }
            },
            onChanged: { addListener() { } }
        },
        i18n: {
            getMessage() { return 'Block this channel'; }
        },
        contextMenus: {
            async removeAll() { created.length = 0; },
            create(entry) { created.push(entry); },
            onClicked: { addListener() { } }
        },
        tabs: {
            sendMessage() { return Promise.resolve(); }
        }
    };

    loadBackground(chromeMock);
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(created.length, 0);

    stored = { channelBlockerContextMenu: true };
    loadBackground(chromeMock);
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(created[0].id, 'pandatube-block-channel');
    assert.equal(created[0].documentUrlPatterns[0], 'https://www.youtube.com/*');
});

test('isolated bridge forwards the context menu click to the page', () => {
    const env = createDom(feedHtml());
    let received = 0;
    env.document.addEventListener('yttwBlockContextChannel', () => { received++; });

    let listener;
    loadBridge(env, {
        runtime: {
            onMessage: {
                addListener(fn) { listener = fn; }
            }
        },
        storage: {
            local: {
                async get() { return {}; },
                async set() { }
            }
        }
    });

    listener({ type: 'pandatube-block-channel' });
    assert.equal(received, 1);
});

test('channel block locale strings exist for en, de, and pt_BR', () => {
    for (const locale of ['en', 'de', 'pt_BR']) {
        const messages = localeMessages(locale);
        for (const key of [
            'channel_blocker_hover_button',
            'channel_blocker_context_menu',
            'block_this_channel',
            'channel_blocked_feedback',
            'undo'
        ]) {
            assert.equal(typeof messages[key]?.message, 'string', `${locale} missing ${key}`);
        }
    }
});

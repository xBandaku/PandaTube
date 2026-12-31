const MENU_ID = 'pandatube-block-channel';

if (chrome.storage?.session?.setAccessLevel) {
    chrome.storage.session.setAccessLevel({
        accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS'
    }).catch(function () { });
}

chrome.runtime.onInstalled.addListener(syncContextMenu);
chrome.runtime.onStartup?.addListener?.(syncContextMenu);
chrome.storage.onChanged.addListener(function (changes, area) {
    if (area && area !== 'local') return;
    if (changes.channelBlockerContextMenu) syncContextMenu();
});

chrome.contextMenus.onClicked.addListener(function (info, tab) {
    if (info.menuItemId !== MENU_ID || !tab?.id) return;
    chrome.tabs.sendMessage(tab.id, { type: 'pandatube-block-channel' }).catch(function () { });
});

syncContextMenu();

async function syncContextMenu() {
    try {
        await chrome.contextMenus.removeAll();
    } catch { }

    const settings = await chrome.storage.local.get('channelBlockerContextMenu');
    if (!settings.channelBlockerContextMenu) return;

    chrome.contextMenus.create({
        id: MENU_ID,
        title: chrome.i18n.getMessage('block_this_channel') || 'Block this channel',
        contexts: ['page', 'link', 'image', 'video'],
        documentUrlPatterns: ['https://www.youtube.com/*']
    });
}

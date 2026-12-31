chrome.runtime.onMessage.addListener(function (message) {
    if (message?.type !== 'pandatube-block-channel') return;
    document.dispatchEvent(new CustomEvent('yttwBlockContextChannel'));
});

migrateStoredKeywordList();

async function migrateStoredKeywordList() {
    try {
        const settings = await chrome.storage.local.get('blockedKeywords');
        const api = globalThis.pandaTubeKeywordMatch;
        if (!api || !api.keywordListNeedsMigration(settings.blockedKeywords)) return;
        await chrome.storage.local.set({
            blockedKeywords: api.migrateKeywordList(settings.blockedKeywords)
        });
    } catch { }
}

ytTweaks.tweaks.push(function (settings) {
    const matchApi = globalThis.pandaTubeKeywordMatch;
    const entries = matchApi ? matchApi.migrateKeywordList(settings.blockedKeywords) : normalizeLegacyKeywords(settings.blockedKeywords);
    const matchers = matchApi ? matchApi.compileKeywordMatchers(entries) : [];
    if (!settings.keywordBlocker || !entries.length) return;

    ytTweaks.sheet.textContent += `
    .yttw-keyword-blocked {
      display: none !important;
    }
    `;

    const CARD_SELECTOR = [
        'ytd-rich-item-renderer',
        'ytd-video-renderer',
        'ytd-grid-video-renderer',
        'ytd-compact-video-renderer',
        'ytd-reel-item-renderer',
        'ytm-shorts-lockup-view-model',
        'yt-lockup-view-model',
        'ytd-playlist-video-renderer'
    ].join(',');

    let scheduled = false;

    function scan() {
        scheduled = false;
        for (const card of document.querySelectorAll(CARD_SELECTOR)) {
            const root = getCardRoot(card);
            if (cardMatchesBlockedKeyword(root, entries)) root.classList.add('yttw-keyword-blocked');
            else root.classList.remove('yttw-keyword-blocked');
        }
    }

    function scheduleScan() {
        if (scheduled) return;
        scheduled = true;
        setTimeout(scan, 50);
    }

    const observer = new MutationObserver(scheduleScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('yt-navigate-finish', scheduleScan);
    scheduleScan();

    ytTweaks.keywordBlocker = {
        keywords: entries.map(entry => entry.mode === 'substring' ? entry.text.toLowerCase() : entry.text),
        entries,
        normalizeBlockedKeyword,
        getVideoTitle,
        cardMatchesBlockedKeyword,
        storageChanged() {
            observer.disconnect();
            document.removeEventListener('yt-navigate-finish', scheduleScan);
            for (const el of document.querySelectorAll('.yttw-keyword-blocked')) {
                el.classList.remove('yttw-keyword-blocked');
            }
        }
    };

    function normalizeLegacyKeywords(list) {
        if (!Array.isArray(list)) return [];
        return [...new Set(list.map(normalizeBlockedKeyword).filter(Boolean))].map(text => ({ text, mode: 'substring' }));
    }

    function normalizeBlockedKeyword(entry) {
        if (entry && typeof entry === 'object') return String(entry.text || entry.keyword || '').trim().toLowerCase();
        return String(entry || '').trim().toLowerCase();
    }

    function getVideoTitle(card) {
        if (!card) return '';

        const el = card.querySelector('#video-title, a#video-title-link, .yt-lockup-metadata-view-model__title, .ytLockupMetadataViewModelTitle, h3 a, h3')
            || card.querySelector('a[href*="/watch"][title], a[href*="/shorts/"][title]');
        return String(el?.getAttribute?.('title') || el?.textContent || '').trim();
    }

    function cardMatchesBlockedKeyword(card, blockedKeywords) {
        const title = getVideoTitle(card);
        if (!title) return false;

        try {
            if (matchApi) {
                const compiled = Array.isArray(blockedKeywords) && blockedKeywords[0]?.test
                    ? blockedKeywords
                    : (blockedKeywords === entries ? matchers : matchApi.compileKeywordMatchers(blockedKeywords));
                return matchApi.titleMatchesKeywords(title, compiled);
            }

            const lowered = title.toLowerCase();
            return (blockedKeywords || []).some(keyword => lowered.includes(normalizeBlockedKeyword(keyword)));
        } catch {
            return false;
        }
    }

    function getCardRoot(el) {
        return el.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-reel-item-renderer, ytd-playlist-video-renderer') || el;
    }
});

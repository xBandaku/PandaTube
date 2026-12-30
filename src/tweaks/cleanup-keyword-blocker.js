ytTweaks.tweaks.push(function (settings) {
    const keywords = normalizeBlockedKeywords(settings.blockedKeywords);
    if (!settings.keywordBlocker || !keywords.length) return;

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
            if (cardMatchesBlockedKeyword(root, keywords)) root.classList.add('yttw-keyword-blocked');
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
        keywords,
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

    function normalizeBlockedKeywords(list) {
        if (!Array.isArray(list)) return [];
        return [...new Set(list.map(normalizeBlockedKeyword).filter(Boolean))];
    }

    function normalizeBlockedKeyword(entry) {
        return String(entry || '').trim().toLowerCase();
    }

    function getVideoTitle(card) {
        if (!card) return '';

        const el = card.querySelector('#video-title, a#video-title-link, .yt-lockup-metadata-view-model__title, .ytLockupMetadataViewModelTitle, h3 a, h3')
            || card.querySelector('a[href*="/watch"][title], a[href*="/shorts/"][title]');
        return String(el?.getAttribute?.('title') || el?.textContent || '').trim();
    }

    function cardMatchesBlockedKeyword(card, blockedKeywords) {
        const title = getVideoTitle(card).toLowerCase();
        if (!title) return false;
        return blockedKeywords.some(keyword => title.includes(keyword));
    }

    function getCardRoot(el) {
        return el.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-reel-item-renderer, ytd-playlist-video-renderer') || el;
    }
});

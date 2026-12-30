ytTweaks.tweaks.push(function (settings) {
    const blocked = normalizeBlockedChannels(settings.blockedChannels);
    if (!settings.channelBlocker || !blocked.length) return;

    ytTweaks.sheet.textContent += `
    .yttw-channel-blocked {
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
            if (cardMatchesBlockedChannel(root, blocked)) root.classList.add('yttw-channel-blocked');
            else root.classList.remove('yttw-channel-blocked');
        }
    }

    function scheduleScan() {
        if (scheduled) return;
        scheduled = true;
        (window.requestAnimationFrame || setTimeout)(scan, 0);
    }

    const observer = new MutationObserver(scheduleScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('yt-navigate-finish', scheduleScan);
    scheduleScan();

    ytTweaks.channelBlocker = {
        blocked,
        normalizeBlockedChannel,
        getChannelIdentifiers,
        cardMatchesBlockedChannel,
        storageChanged() {
            observer.disconnect();
            document.removeEventListener('yt-navigate-finish', scheduleScan);
            for (const el of document.querySelectorAll('.yttw-channel-blocked')) {
                el.classList.remove('yttw-channel-blocked');
            }
        }
    };

    function normalizeBlockedChannels(list) {
        if (!Array.isArray(list)) return [];
        return [...new Set(list.map(normalizeBlockedChannel).filter(Boolean))];
    }

    function normalizeBlockedChannel(entry) {
        let value = String(entry || '').trim();
        if (!value) return '';

        try {
            if (/^https?:\/\//i.test(value) || /^(www\.)?youtube\.com\//i.test(value)) {
                value = new URL(value.startsWith('http') ? value : 'https://' + value).pathname;
            }
        } catch { }

        value = value.replace(/^\/+/, '');

        const handle = value.match(/(?:^|\/)@([^/?#]+)/);
        if (handle) return decodeURIComponent(handle[1]).toLowerCase();

        const channelId = value.match(/(?:^|\/)channel\/([^/?#]+)/i);
        if (channelId) return decodeURIComponent(channelId[1]).toLowerCase();

        const custom = value.match(/(?:^|\/)(?:c|user)\/([^/?#]+)/i);
        if (custom) return decodeURIComponent(custom[1]).toLowerCase();

        return value.replace(/^@/, '').toLowerCase();
    }

    function getChannelIdentifiers(card) {
        const ids = new Set();
        if (!card) return ids;

        for (const link of card.querySelectorAll('a[href*="/@"], a[href*="/channel/"], a[href*="/c/"], a[href*="/user/"]')) {
            addChannelValue(ids, link.getAttribute('href'));
            addChannelValue(ids, link.textContent);
        }

        for (const el of card.querySelectorAll('#channel-name, ytd-channel-name, .ytd-channel-name, yt-formatted-string.ytd-channel-name, .yt-content-metadata-view-model__metadata-text')) {
            addChannelValue(ids, el.textContent);
            const nested = el.querySelector?.('a');
            if (nested) {
                addChannelValue(ids, nested.getAttribute('href'));
                addChannelValue(ids, nested.textContent);
            }
        }

        return ids;
    }

    function addChannelValue(ids, value) {
        const normalized = normalizeBlockedChannel(value);
        if (normalized) ids.add(normalized);

        const text = String(value || '').trim().toLowerCase().replace(/^@/, '');
        if (text) ids.add(text);
    }

    function cardMatchesBlockedChannel(card, blockedChannels) {
        const ids = getChannelIdentifiers(card);
        return blockedChannels.some(entry => ids.has(entry));
    }

    function getCardRoot(el) {
        return el.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-reel-item-renderer, ytd-playlist-video-renderer') || el;
    }
});

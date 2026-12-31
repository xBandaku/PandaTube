ytTweaks.tweaks.push(function (settings) {
    let blocked = normalizeBlockedChannels(settings.blockedChannels);
    const hoverEnabled = Boolean(settings.channelBlockerHoverButton);
    const contextEnabled = Boolean(settings.channelBlockerContextMenu);
    let hidingEnabled = Boolean(settings.channelBlocker && blocked.length);

    if (!hidingEnabled && !hoverEnabled && !contextEnabled) return;

    ytTweaks.sheet.textContent += `
    .yttw-channel-blocked {
      display: none !important;
    }
    .yttw-block-channel-host {
      position: relative !important;
    }
    .yttw-block-channel-btn {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 20;
      opacity: 0;
      pointer-events: none;
      border: 0;
      border-radius: 999px;
      padding: 4px 8px;
      font: 12px/1.2 Roboto, Arial, sans-serif;
      color: #fff;
      background: rgba(15, 15, 15, 0.82);
      cursor: pointer;
    }
    .yttw-block-channel-host:hover .yttw-block-channel-btn,
    .yttw-block-channel-btn:focus {
      opacity: 1;
      pointer-events: auto;
    }
    .yttw-block-channel-toast {
      position: fixed;
      left: 50%;
      bottom: 24px;
      transform: translateX(-50%);
      z-index: 2147483646;
      display: flex;
      align-items: center;
      gap: 12px;
      max-width: min(520px, calc(100vw - 32px));
      padding: 12px 16px;
      border-radius: 12px;
      background: #212121;
      color: #fff;
      font: 14px/1.4 Roboto, Arial, sans-serif;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }
    .yttw-block-channel-toast button {
      border: 0;
      background: transparent;
      color: #3ea6ff;
      font: inherit;
      cursor: pointer;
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
        'ytd-playlist-video-renderer',
        'ytd-channel-renderer'
    ].join(',');

    let scheduled = false;
    let lastContextChannel = null;
    let toastTimer = 0;

    function scan() {
        scheduled = false;
        for (const card of document.querySelectorAll(CARD_SELECTOR)) {
            const root = getCardRoot(card);
            if (hidingEnabled && cardMatchesBlockedChannel(root, blocked)) root.classList.add('yttw-channel-blocked');
            else root.classList.remove('yttw-channel-blocked');

            if (hoverEnabled) ensureHoverButton(root);
        }

        if (hidingEnabled) {
            for (const shelf of document.querySelectorAll('ytd-shelf-renderer, ytd-rich-section-renderer')) {
                const videos = [...shelf.querySelectorAll('ytd-video-renderer, ytd-rich-item-renderer, ytd-grid-video-renderer, yt-lockup-view-model, ytd-reel-item-renderer')];
                if (videos.length && videos.every(video => video.classList.contains('yttw-channel-blocked') || video.closest('.yttw-channel-blocked'))) {
                    shelf.classList.add('yttw-channel-blocked');
                } else {
                    shelf.classList.remove('yttw-channel-blocked');
                }
            }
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
    if (contextEnabled) document.addEventListener('contextmenu', rememberContextChannel, true);
    document.addEventListener('yttwBlockContextChannel', blockContextChannel);
    scheduleScan();

    ytTweaks.channelBlocker = {
        blocked,
        hoverEnabled,
        contextEnabled,
        normalizeBlockedChannel,
        getChannelIdentifiers,
        getPreferredChannelEntry,
        cardMatchesBlockedChannel,
        blockChannel,
        storageChanged() {
            observer.disconnect();
            document.removeEventListener('yt-navigate-finish', scheduleScan);
            document.removeEventListener('contextmenu', rememberContextChannel, true);
            document.removeEventListener('yttwBlockContextChannel', blockContextChannel);
            for (const el of document.querySelectorAll('.yttw-channel-blocked')) {
                el.classList.remove('yttw-channel-blocked');
            }
            for (const el of document.querySelectorAll('.yttw-block-channel-btn, .yttw-block-channel-toast')) {
                el.remove();
            }
            for (const el of document.querySelectorAll('.yttw-block-channel-host')) {
                el.classList.remove('yttw-block-channel-host');
            }
        }
    };

    function rememberContextChannel(event) {
        const card = event.target?.closest?.(CARD_SELECTOR);
        lastContextChannel = card ? getPreferredChannelEntry(getCardRoot(card)) : null;
        if (lastContextChannel) {
            document.documentElement.dataset.yttwContextChannel = lastContextChannel.value;
            document.documentElement.dataset.yttwContextChannelLabel = lastContextChannel.label;
        } else {
            delete document.documentElement.dataset.yttwContextChannel;
            delete document.documentElement.dataset.yttwContextChannelLabel;
        }
    }

    function blockContextChannel() {
        const value = lastContextChannel?.value || document.documentElement.dataset.yttwContextChannel;
        const label = lastContextChannel?.label || document.documentElement.dataset.yttwContextChannelLabel || value;
        if (value) blockChannel(value, label);
    }

    function ensureHoverButton(card) {
        if (!card || card.querySelector(':scope > .yttw-block-channel-btn')) return;
        const channel = getPreferredChannelEntry(card);
        if (!channel) return;

        card.classList.add('yttw-block-channel-host');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'yttw-block-channel-btn';
        button.textContent = 'Block';
        ytTweaks.getMessage?.('block_this_channel').then(message => {
            if (message) button.textContent = message;
        }).catch(() => { });
        button.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            blockChannel(channel.value, channel.label);
        });
        card.appendChild(button);
    }

    async function blockChannel(value, label) {
        const normalized = normalizeBlockedChannel(value);
        if (!normalized) return;

        const current = Array.isArray(settings.blockedChannels) ? settings.blockedChannels.slice() : [];
        const alreadyBlocked = normalizeBlockedChannels(current).includes(normalized);
        const previous = {
            blockedChannels: current.slice(),
            channelBlocker: Boolean(settings.channelBlocker)
        };

        if (!alreadyBlocked) current.push(value);

        const next = {
            blockedChannels: current,
            channelBlocker: true
        };
        settings.blockedChannels = current;
        settings.channelBlocker = true;
        replaceBlocked(current);
        hidingEnabled = blocked.length > 0;
        document.dispatchEvent(new CustomEvent('yttwSaveSetting', { detail: next }));
        scan();

        const blockedText = await localized('channel_blocked_feedback', 'Blocked {channel}');
        const undoText = await localized('undo', 'Undo');
        showToast(blockedText.replace('{channel}', label || value), undoText, previous);
    }

    async function localized(key, fallback) {
        try {
            const message = await ytTweaks.getMessage?.(key);
            return message || fallback;
        } catch {
            return fallback;
        }
    }

    function showToast(message, undoText, previous) {
        document.querySelector('.yttw-block-channel-toast')?.remove();
        const toast = document.createElement('div');
        toast.className = 'yttw-block-channel-toast';
        toast.setAttribute('role', 'status');

        const text = document.createElement('span');
        text.textContent = message;
        const undo = document.createElement('button');
        undo.type = 'button';
        undo.textContent = undoText;
        undo.addEventListener('click', function () {
            settings.blockedChannels = previous.blockedChannels;
            settings.channelBlocker = previous.channelBlocker;
            replaceBlocked(previous.blockedChannels);
            hidingEnabled = Boolean(previous.channelBlocker && blocked.length);
            document.dispatchEvent(new CustomEvent('yttwSaveSetting', { detail: previous }));
            scan();
            toast.remove();
        });

        toast.append(text, undo);
        document.documentElement.appendChild(toast);
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.remove(), 6000);
    }

    function replaceBlocked(list) {
        const next = normalizeBlockedChannels(list);
        blocked.splice(0, blocked.length, ...next);
    }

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

    function getPreferredChannelEntry(card) {
        if (!card) return null;

        const handleLink = card.querySelector('a[href*="/@"]');
        if (handleLink) {
            const href = handleLink.getAttribute('href');
            return { value: href, label: handleLink.textContent.trim() || href };
        }

        const idLink = card.querySelector('a[href*="/channel/"]');
        if (idLink) {
            const href = idLink.getAttribute('href');
            return { value: href, label: idLink.textContent.trim() || href };
        }

        const customLink = card.querySelector('a[href*="/c/"], a[href*="/user/"]');
        if (customLink) {
            const href = customLink.getAttribute('href');
            return { value: href, label: customLink.textContent.trim() || href };
        }

        const name = card.querySelector('#channel-name, ytd-channel-name, .yt-content-metadata-view-model__metadata-text, .ytContentMetadataViewModelMetadataText');
        const text = name?.textContent?.trim();
        if (text) return { value: text, label: text };

        const aria = card.querySelector('[aria-label^="Go to channel "]');
        if (aria) {
            const label = aria.getAttribute('aria-label').replace(/^Go to channel\s+/i, '').trim();
            if (label) return { value: label, label };
        }

        return null;
    }

    function getChannelIdentifiers(card) {
        const ids = new Set();
        if (!card) return ids;

        for (const link of card.querySelectorAll('a[href*="/@"], a[href*="/channel/"], a[href*="/c/"], a[href*="/user/"]')) {
            addChannelValue(ids, link.getAttribute('href'));
            addChannelValue(ids, link.textContent);
        }

        for (const el of card.querySelectorAll('#channel-name, ytd-channel-name, .ytd-channel-name, yt-formatted-string.ytd-channel-name, .yt-content-metadata-view-model__metadata-text, .ytContentMetadataViewModelMetadataText')) {
            addChannelValue(ids, el.textContent);
            const nested = el.querySelector?.('a');
            if (nested) {
                addChannelValue(ids, nested.getAttribute('href'));
                addChannelValue(ids, nested.textContent);
            }
        }

        for (const el of card.querySelectorAll('[aria-label^="Go to channel "]')) {
            addChannelValue(ids, el.getAttribute('aria-label').replace(/^Go to channel\s+/i, ''));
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
        return el.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-reel-item-renderer, ytd-playlist-video-renderer, ytd-channel-renderer') || el;
    }
});

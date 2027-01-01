(function () {
    const HASH_PREFIX_LENGTH = 4;
    const CARD_SELECTOR = [
        'yt-lockup-view-model',
        'ytd-rich-item-renderer',
        'ytd-video-renderer',
        'ytd-compact-video-renderer',
        'ytd-grid-video-renderer',
        'ytd-playlist-video-renderer',
        'ytd-playlist-panel-video-renderer',
        'ytd-rich-grid-media',
        'ytm-shorts-lockup-view-model'
    ].join(', ');
    const TITLE_SELECTOR = [
        'a.ytLockupMetadataViewModelTitle',
        '#video-title',
        'h3 a[href*="/watch"]',
        '.ytLockupMetadataViewModelHeadingReset'
    ].join(', ');
    const WATCH_TITLE_SELECTOR = 'ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1';
    const SCAN_DELAY_MS = 150;
    const MAX_PREFIX_CACHE = 200;

    function isVideoId(value) {
        return typeof value == 'string' && /^[\w-]{11}$/.test(value);
    }

    function videoIdFromHref(href) {
        if (!href || typeof href != 'string') return null;
        let url;
        try {
            url = new URL(href, 'https://www.youtube.com');
        } catch {
            return null;
        }
        if (!/(^|\.)youtube\.com$/.test(url.hostname)) return null;
        let id = null;
        if (url.pathname == '/watch') id = url.searchParams.get('v');
        else {
            const match = url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/);
            if (match) id = match[1];
        }
        return isVideoId(id) ? id : null;
    }

    async function sha256Hex(value) {
        const webCrypto = (typeof crypto != 'undefined' && crypto.subtle) ? crypto : globalThis.crypto;
        const digest = await webCrypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
        return [...new Uint8Array(digest)].map(function (byte) {
            return byte.toString(16).padStart(2, '0');
        }).join('');
    }

    async function hashPrefix(videoId) {
        return (await sha256Hex(videoId)).slice(0, HASH_PREFIX_LENGTH);
    }

    function buildBrandingUrl(prefix) {
        return 'https://sponsor.ajay.app/api/branding/' + prefix;
    }

    // ">" before a word tells DeArrow's formatter to leave that word alone.
    // Without a formatter, the marker is simply removed.
    function formatTitle(title) {
        return String(title).replace(/>(?=\S)/g, '').replace(/\s+/g, ' ').trim();
    }

    function isTrusted(entry) {
        if (!entry || typeof entry != 'object') return false;
        if (entry.locked === true) return true;
        const votes = Number(entry.votes);
        return Number.isFinite(votes) && votes >= 0;
    }

    function brandingForVideo(payload, videoId) {
        if (!payload || typeof payload != 'object' || Array.isArray(payload)) return null;
        const entry = payload[videoId];
        return entry && typeof entry == 'object' ? entry : null;
    }

    // Returns the replacement title, or null to leave YouTube's title alone.
    function pickTitle(branding) {
        if (!branding || !Array.isArray(branding.titles) || !branding.titles.length) return null;
        const first = branding.titles[0];
        if (!isTrusted(first) || first.original === true) return null;
        if (typeof first.title != 'string') return null;
        const formatted = formatTitle(first.title);
        return formatted || null;
    }

    // Returns a timestamp in seconds, or null to leave YouTube's thumbnail alone.
    function pickThumbnail(branding) {
        if (!branding || !Array.isArray(branding.thumbnails) || !branding.thumbnails.length) return null;
        const first = branding.thumbnails[0];
        if (!isTrusted(first) || first.original === true) return null;
        if (first.timestamp === null || first.timestamp === undefined) return null;
        const timestamp = Number(first.timestamp);
        if (!Number.isFinite(timestamp) || timestamp < 0) return null;
        return timestamp;
    }

    function buildThumbnailUrl(videoId, timestamp, fallbackUrl) {
        let url = 'https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=' + encodeURIComponent(videoId)
            + '&time=' + encodeURIComponent(String(Math.round(timestamp * 1000) / 1000));
        if (typeof fallbackUrl == 'string' && fallbackUrl.startsWith('https://i.ytimg.com/')) {
            url += '&redirectUrl=' + encodeURIComponent(fallbackUrl);
        }
        return url;
    }

    const helpers = {
        HASH_PREFIX_LENGTH: HASH_PREFIX_LENGTH,
        isVideoId: isVideoId,
        videoIdFromHref: videoIdFromHref,
        sha256Hex: sha256Hex,
        hashPrefix: hashPrefix,
        buildBrandingUrl: buildBrandingUrl,
        formatTitle: formatTitle,
        isTrusted: isTrusted,
        brandingForVideo: brandingForVideo,
        pickTitle: pickTitle,
        pickThumbnail: pickThumbnail,
        buildThumbnailUrl: buildThumbnailUrl
    };

    if (typeof module != 'undefined' && module.exports) module.exports = helpers;
    if (typeof ytTweaks == 'undefined') return;

    ytTweaks.deArrowHelpers = helpers;

    ytTweaks.tweaks.push(function (settings) {
        if (!settings.dearrow) return;
        const replaceTitles = settings.dearrowTitles !== false;
        const replaceThumbnails = settings.dearrowThumbnails !== false;
        if (!replaceTitles && !replaceThumbnails) return;

        const prefixCache = new Map();
        const titleState = new Map();
        const imageState = new Map();
        let scanTimer = null;
        let stopped = false;
        let scanning = false;
        let rescanPending = false;

        function loadPrefix(prefix) {
            if (prefixCache.has(prefix)) return prefixCache.get(prefix);
            const pending = ytTweaks.fetchCommunityApi(buildBrandingUrl(prefix)).then(function (payload) {
                return payload && typeof payload == 'object' ? payload : {};
            }).catch(function () {
                // A failed lookup (rate limit, network error) is not cached, so a later scan can retry.
                if (prefixCache.get(prefix) === pending) prefixCache.delete(prefix);
                return {};
            });
            prefixCache.set(prefix, pending);
            while (prefixCache.size > MAX_PREFIX_CACHE) {
                prefixCache.delete(prefixCache.keys().next().value);
            }
            return pending;
        }

        async function brandingFor(videoId) {
            const prefix = await hashPrefix(videoId);
            const payload = await loadPrefix(prefix);
            return brandingForVideo(payload, videoId);
        }

        function textTarget(element) {
            if (!element) return null;
            // Prefer the innermost element that holds the text.
            const inner = element.querySelector('span.ytAttributedStringHost, yt-attributed-string, span');
            if (inner && inner.textContent.trim() && !inner.querySelector('a, img')) return inner;
            return element;
        }

        function applyTitle(element, videoId, title) {
            const target = textTarget(element);
            if (!target) return;
            let state = titleState.get(target);
            const current = target.textContent;
            if (!state) {
                state = { original: current, applied: null, videoId: videoId };
                titleState.set(target, state);
            } else if (state.videoId != videoId) {
                // Element reused for another video: whatever is shown now is YouTube's text
                // unless it is still our previous replacement.
                if (current != state.applied) state.original = current;
                if (state.element && state.elementTitle !== undefined && state.element.hasAttribute('title')) {
                    const attr = state.element.getAttribute('title');
                    // Keep the saved attribute unless it is still our previous replacement.
                    if (attr != state.applied) state.elementTitle = attr;
                    else if (state.elementTitle !== attr) state.element.setAttribute('title', state.elementTitle);
                }
                state.videoId = videoId;
                state.applied = null;
            } else if (current != state.applied && current != state.original) {
                state.original = current;
            }

            if (!title) {
                if (state.applied !== null && target.textContent == state.applied) target.textContent = state.original;
                if (state.element && state.elementTitle !== undefined && state.element.isConnected
                    && state.element.getAttribute('title') != state.elementTitle) {
                    state.element.setAttribute('title', state.elementTitle);
                }
                state.applied = null;
                return;
            }
            if (target.textContent != title) target.textContent = title;
            state.applied = title;
            if (element.hasAttribute && element.hasAttribute('title')) {
                if (state.elementTitle === undefined) state.elementTitle = element.getAttribute('title');
                if (element.getAttribute('title') != title) element.setAttribute('title', title);
                state.element = element;
            }
        }

        function restoreTitle(target, state) {
            if (state.applied !== null && target.textContent == state.applied) target.textContent = state.original;
            if (state.element && state.elementTitle !== undefined && state.element.isConnected) {
                state.element.setAttribute('title', state.elementTitle);
            }
        }

        function isGeneratedThumbnail(url) {
            return typeof url == 'string' && url.startsWith('https://dearrow-thumb.ajay.app/');
        }

        function applyThumbnail(img, videoId, timestamp) {
            let state = imageState.get(img);
            const currentSrc = img.getAttribute('src') || '';
            if (!state) {
                state = { originalSrc: currentSrc, originalSrcset: img.getAttribute('srcset'), applied: null, videoId: videoId, failed: false };
                imageState.set(img, state);
            } else if (state.videoId != videoId) {
                if (!isGeneratedThumbnail(currentSrc)) {
                    state.originalSrc = currentSrc;
                    state.originalSrcset = img.getAttribute('srcset');
                }
                state.videoId = videoId;
                state.applied = null;
                state.failed = false;
            } else if (!isGeneratedThumbnail(currentSrc) && currentSrc && currentSrc != state.originalSrc) {
                state.originalSrc = currentSrc;
                state.originalSrcset = img.getAttribute('srcset');
                state.applied = null;
            }

            if (timestamp === null || state.failed) {
                restoreImage(img, state);
                return;
            }
            const url = buildThumbnailUrl(videoId, timestamp, state.originalSrc);
            if (state.applied == url && img.getAttribute('src') == url) {
                // YouTube may put srcset back; it would override the generated thumbnail.
                if (img.hasAttribute('srcset')) {
                    if (!state.originalSrcset) state.originalSrcset = img.getAttribute('srcset');
                    img.removeAttribute('srcset');
                }
                return;
            }
            if (!state.listening) {
                state.listening = true;
                img.addEventListener('error', function () {
                    const latest = imageState.get(img);
                    if (!latest || !isGeneratedThumbnail(img.getAttribute('src'))) return;
                    latest.failed = true;
                    restoreImage(img, latest);
                });
            }
            state.applied = url;
            if (img.hasAttribute('srcset')) img.removeAttribute('srcset');
            img.setAttribute('src', url);
        }

        function restoreImage(img, state) {
            if (!isGeneratedThumbnail(img.getAttribute('src'))) return;
            if (state.originalSrc) img.setAttribute('src', state.originalSrc);
            else img.removeAttribute('src');
            if (state.originalSrcset !== null && state.originalSrcset !== undefined) img.setAttribute('srcset', state.originalSrcset);
            state.applied = null;
        }

        function cardVideoId(card) {
            const links = card.querySelectorAll('a[href]');
            for (const link of links) {
                const id = videoIdFromHref(link.getAttribute('href'));
                if (id) return id;
            }
            return null;
        }

        function collectCards() {
            const cards = [];
            const seen = new Set();
            for (const card of document.querySelectorAll(CARD_SELECTOR)) {
                // Skip nested card containers so each video is handled once.
                if (card.parentElement && card.parentElement.closest(CARD_SELECTOR)) continue;
                if (seen.has(card)) continue;
                seen.add(card);
                cards.push(card);
            }
            return cards;
        }

        function titleElementFor(card) {
            for (const candidate of card.querySelectorAll(TITLE_SELECTOR)) {
                if (candidate.textContent.trim()) return candidate;
            }
            return null;
        }

        function thumbnailFor(card) {
            const images = card.querySelectorAll('a[href] img, yt-thumbnail-view-model img, ytd-thumbnail img');
            for (const img of images) {
                if (img.closest('yt-avatar-shape, .ytLockupMetadataViewModelAvatar, #avatar, #channel-thumbnail')) continue;
                return img;
            }
            return null;
        }

        async function processCard(card) {
            const videoId = cardVideoId(card);
            if (!videoId) return;
            const titleElement = replaceTitles ? titleElementFor(card) : null;
            const img = replaceThumbnails ? thumbnailFor(card) : null;
            if (!titleElement && !img) return;
            const branding = await brandingFor(videoId);
            if (stopped || !card.isConnected) return;
            // The card may have been reused for another video while the lookup was pending.
            if (cardVideoId(card) != videoId) {
                scheduleScan();
                return;
            }
            if (titleElement && titleElement.isConnected) applyTitle(titleElement, videoId, pickTitle(branding));
            if (img && img.isConnected) applyThumbnail(img, videoId, pickThumbnail(branding));
        }

        async function processWatchTitle() {
            if (!replaceTitles) return;
            if (location.pathname != '/watch') return;
            const videoId = ytTweaks.getWatchVideoId ? ytTweaks.getWatchVideoId() : new URLSearchParams(location.search).get('v');
            if (!isVideoId(videoId)) return;
            const heading = document.querySelector(WATCH_TITLE_SELECTOR);
            if (!heading || !heading.textContent.trim()) return;
            const branding = await brandingFor(videoId);
            if (stopped) return;
            if (ytTweaks.getWatchVideoId && ytTweaks.getWatchVideoId() != videoId) return;
            applyTitle(heading, videoId, pickTitle(branding));
        }

        // Cards removed by SPA navigation should not stay referenced by the state maps.
        function pruneDisconnected() {
            for (const [target] of titleState) {
                if (!target.isConnected) titleState.delete(target);
            }
            for (const [img] of imageState) {
                if (!img.isConnected) imageState.delete(img);
            }
        }

        async function scan() {
            if (stopped) return;
            if (scanning) {
                // Cards added while a lookup is in flight are picked up afterwards.
                rescanPending = true;
                return;
            }
            scanning = true;
            pruneDisconnected();
            try {
                const jobs = collectCards().map(processCard);
                jobs.push(processWatchTitle());
                await Promise.all(jobs);
            } catch {
            } finally {
                scanning = false;
                if (rescanPending && !stopped) {
                    rescanPending = false;
                    scheduleScan();
                }
            }
        }

        function scheduleScan() {
            if (stopped || scanTimer) return;
            scanTimer = setTimeout(function () {
                scanTimer = null;
                scan();
            }, SCAN_DELAY_MS);
        }

        const observer = new MutationObserver(function () {
            scheduleScan();
        });
        observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'src', 'srcset'], characterData: true });

        function onNavigate() {
            scheduleScan();
        }
        document.addEventListener('yt-navigate-finish', onNavigate);
        document.addEventListener('yt-page-data-updated', onNavigate);
        scan();

        ytTweaks.deArrow = {
            scan: scan,
            storageChanged() {
                stopped = true;
                observer.disconnect();
                clearTimeout(scanTimer);
                document.removeEventListener('yt-navigate-finish', onNavigate);
                document.removeEventListener('yt-page-data-updated', onNavigate);
                for (const [target, state] of titleState) {
                    if (target.isConnected) restoreTitle(target, state);
                }
                for (const [img, state] of imageState) {
                    if (img.isConnected) restoreImage(img, state);
                }
                titleState.clear();
                imageState.clear();
            }
        };
    });
})();

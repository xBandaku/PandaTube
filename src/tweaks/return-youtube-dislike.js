(function () {
    function buildVotesUrl(videoId) {
        return 'https://returnyoutubedislikeapi.com/votes?videoId=' + encodeURIComponent(videoId);
    }

    function isVideoId(videoId) {
        return typeof videoId == 'string' && /^[\w-]{11}$/.test(videoId);
    }

    function formatDislikeCount(count) {
        const value = Number(count);
        if (!Number.isFinite(value) || value < 0) return '';
        if (value < 1000) return String(Math.round(value));
        const units = [
            { limit: 1e9, suffix: 'B' },
            { limit: 1e6, suffix: 'M' },
            { limit: 1e3, suffix: 'K' }
        ];
        for (const unit of units) {
            if (value >= unit.limit) {
                const scaled = value / unit.limit;
                const digits = scaled >= 100 ? 0 : 1;
                return scaled.toFixed(digits).replace(/\.0$/, '') + unit.suffix;
            }
        }
        return String(Math.round(value));
    }

    function parseVotes(payload) {
        if (!payload || typeof payload != 'object') return null;
        const dislikes = Number(payload.dislikes);
        if (!Number.isFinite(dislikes) || dislikes < 0) return null;
        return {
            id: payload.id,
            dislikes: dislikes,
            likes: Number(payload.likes),
            deleted: !!payload.deleted
        };
    }

    const helpers = {
        buildVotesUrl: buildVotesUrl,
        isVideoId: isVideoId,
        formatDislikeCount: formatDislikeCount,
        parseVotes: parseVotes
    };

    if (typeof module != 'undefined' && module.exports) module.exports = helpers;
    if (typeof ytTweaks == 'undefined') return;

    ytTweaks.returnYoutubeDislikeHelpers = helpers;

    ytTweaks.tweaks.push(function (settings) {
        if (!settings.returnYoutubeDislike) return;

        let currentVideoId = null;
        let currentCount = '';
        let requestId = 0;
        const cache = Object.create(null);
        const CACHE_TTL_MS = 10 * 60 * 1000;
        const CACHE_LIMIT = 64;

        ytTweaks.sheet.textContent += `
        .yttw-ryd-count {
          margin-inline-start: 6px;
          font-size: 1.4rem;
          font-weight: 500;
          line-height: 1;
          white-space: nowrap;
        }
        ytd-shorts .yttw-ryd-count,
        #shorts-player .yttw-ryd-count {
          display: block;
          margin: 4px 0 0;
          font-size: 1.2rem;
          text-align: center;
        }
        `;

        function dislikeButtons() {
            return [...document.querySelectorAll('dislike-button-view-model button, #segmented-dislike-button button, ytd-toggle-button-renderer#button.ytd-toggle-button-renderer button')].filter(function (button) {
                if (!button.clientWidth && !button.closest('dislike-button-view-model, #segmented-dislike-button')) return false;
                const label = (button.getAttribute('aria-label') || '').toLowerCase();
                if (label.includes('like') && !label.includes('dislike')) return false;
                return !!button.closest('dislike-button-view-model, #segmented-dislike-button, segmented-like-dislike-button-view-model');
            });
        }

        let renderingCount = false;

        function renderCount() {
            if (renderingCount) return;
            renderingCount = true;
            try {
                const buttons = dislikeButtons();
                for (const button of buttons) {
                    let countEl = button.querySelector('.yttw-ryd-count');
                    if (!currentCount) {
                        countEl?.remove();
                        continue;
                    }
                    if (!countEl) {
                        countEl = document.createElement('span');
                        countEl.className = 'yttw-ryd-count';
                        const textContainer = button.querySelector('.ytSpecButtonShapeNextButtonTextContent, #text');
                        if (textContainer) textContainer.appendChild(countEl);
                        else button.appendChild(countEl);
                    }
                    if (countEl.textContent != currentCount) countEl.textContent = currentCount;
                    countEl.title = currentCount;
                    const existingLabel = button.getAttribute('aria-label') || 'Dislike';
                    if (!existingLabel.includes(currentCount)) {
                        button.setAttribute('aria-label', existingLabel.replace(/\s+\d[\d.,KMB]*$/, '') + ' ' + currentCount);
                    }
                }
            } finally {
                renderingCount = false;
            }
        }

        function clearCount() {
            currentCount = '';
            document.querySelectorAll('.yttw-ryd-count').forEach(function (el) { el.remove(); });
        }

        async function loadVotes(videoId) {
            const thisRequest = ++requestId;
            if (!isVideoId(videoId)) {
                clearCount();
                return;
            }

            const cached = cache[videoId];
            if (cached && cached.expires > Date.now()) {
                currentCount = cached.value;
                renderCount();
                return;
            }
            if (cached) delete cache[videoId];

            try {
                const payload = await ytTweaks.fetchCommunityApi(buildVotesUrl(videoId));
                if (thisRequest != requestId) return;
                const votes = parseVotes(payload);
                if (!votes) {
                    clearCount();
                    return;
                }
                currentCount = formatDislikeCount(votes.dislikes);
                cache[videoId] = { value: currentCount, expires: Date.now() + CACHE_TTL_MS };
                const keys = Object.keys(cache);
                if (keys.length > CACHE_LIMIT) delete cache[keys[0]];
                renderCount();
            } catch {
                if (thisRequest != requestId) return;
                clearCount();
            }
        }

        function onNavigate() {
            const videoId = ytTweaks.getWatchVideoId();
            if (videoId == currentVideoId && currentCount) {
                renderCount();
                return;
            }
            currentVideoId = videoId;
            clearCount();
            loadVotes(videoId);
        }

        document.addEventListener('yt-navigate-finish', onNavigate);
        document.addEventListener('yt-page-data-updated', onNavigate);
        onNavigate();

        const observer = new MutationObserver(function () {
            if (!currentCount) return;
            const missing = dislikeButtons().some(function (button) {
                return button.querySelector('.yttw-ryd-count')?.textContent != currentCount;
            });
            if (missing) renderCount();
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });

        ytTweaks.returnYoutubeDislike = {
            storageChanged() {
                requestId++;
                observer.disconnect();
                document.removeEventListener('yt-navigate-finish', onNavigate);
                document.removeEventListener('yt-page-data-updated', onNavigate);
                clearCount();
            }
        };
    });
})();

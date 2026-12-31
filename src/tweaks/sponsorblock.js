(function () {
    const HASH_PREFIX_LENGTH = 5;
    const CATEGORIES = [
        { id: 'sponsor', setting: 'sbSponsor', defaultAction: 'skip', color: '#00d400' },
        { id: 'selfpromo', setting: 'sbSelfpromo', defaultAction: 'off', color: '#ffff00' },
        { id: 'interaction', setting: 'sbInteraction', defaultAction: 'off', color: '#cc00ff' },
        { id: 'intro', setting: 'sbIntro', defaultAction: 'off', color: '#00ffff' },
        { id: 'outro', setting: 'sbOutro', defaultAction: 'off', color: '#0202ed' },
        { id: 'preview', setting: 'sbPreview', defaultAction: 'off', color: '#008fd6' },
        { id: 'hook', setting: 'sbHook', defaultAction: 'off', color: '#395699' },
        { id: 'music_offtopic', setting: 'sbMusicOfftopic', defaultAction: 'off', color: '#ff9900' },
        { id: 'filler', setting: 'sbFiller', defaultAction: 'off', color: '#7300FF' },
        { id: 'poi_highlight', setting: 'sbPoiHighlight', defaultAction: 'off', color: '#ff1684' },
        { id: 'exclusive_access', setting: 'sbExclusiveAccess', defaultAction: 'off', color: '#008a5c' }
    ];
    const API_CATEGORIES = CATEGORIES.map(function (category) { return category.id; });
    const API_ACTION_TYPES = ['skip', 'mute', 'full', 'poi'];

    function categoryConfig(categoryId) {
        return CATEGORIES.find(function (category) { return category.id == categoryId; });
    }

    function getCategoryAction(settings, categoryId) {
        const config = categoryConfig(categoryId);
        if (!config) return 'off';
        const value = settings[config.setting];
        if (value == 'skip' || value == 'mute' || value == 'show') return value;
        if (value == 'off' || value == '') return 'off';
        return config.defaultAction;
    }

    function enabledCategories(settings) {
        return CATEGORIES.filter(function (category) {
            return getCategoryAction(settings, category.id) != 'off';
        }).map(function (category) { return category.id; });
    }

    async function sha256Hex(value) {
        const webCrypto = (typeof crypto != 'undefined' && crypto.subtle) ? crypto : globalThis.crypto;
        const bytes = new TextEncoder().encode(value);
        const digest = await webCrypto.subtle.digest('SHA-256', bytes);
        return [...new Uint8Array(digest)].map(function (byte) {
            return byte.toString(16).padStart(2, '0');
        }).join('');
    }

    async function hashPrefix(videoId, length) {
        return (await sha256Hex(videoId)).slice(0, length || HASH_PREFIX_LENGTH);
    }

    function buildSkipSegmentsUrl(prefix) {
        const params = new URLSearchParams();
        params.set('categories', JSON.stringify(API_CATEGORIES));
        params.set('actionTypes', JSON.stringify(API_ACTION_TYPES));
        return 'https://sponsor.ajay.app/api/skipSegments/' + prefix + '?' + params.toString();
    }

    function segmentsForVideo(payload, videoId) {
        if (!Array.isArray(payload)) return [];
        const entry = payload.find(function (item) { return item && item.videoID == videoId; });
        if (!entry || !Array.isArray(entry.segments)) return [];
        return entry.segments.filter(function (segment) {
            return segment && Array.isArray(segment.segment) && segment.segment.length >= 2;
        }).map(function (segment) {
            return {
                start: Number(segment.segment[0]),
                end: Number(segment.segment[1]),
                category: segment.category,
                actionType: segment.actionType || 'skip',
                UUID: segment.UUID || '',
                description: segment.description || ''
            };
        }).filter(function (segment) {
            return Number.isFinite(segment.start) && Number.isFinite(segment.end);
        }).sort(function (a, b) { return a.start - b.start; });
    }

    function decorateSegments(segments, settings) {
        return segments.map(function (segment) {
            return Object.assign({}, segment, {
                userAction: getCategoryAction(settings, segment.category)
            });
        }).filter(function (segment) {
            return segment.userAction != 'off';
        });
    }

    function findActiveSegment(segments, currentTime, predicate) {
        return segments.find(function (segment) {
            if (predicate && !predicate(segment)) return false;
            if (segment.actionType == 'poi' || segment.category == 'poi_highlight') {
                return currentTime >= segment.start && currentTime < segment.start + 0.35;
            }
            if (segment.actionType == 'full' || segment.category == 'exclusive_access') return false;
            return currentTime >= segment.start && currentTime < segment.end - 0.05;
        });
    }

    function skipTarget(segment) {
        if (segment.actionType == 'poi' || segment.category == 'poi_highlight') return segment.start;
        return segment.end;
    }

    const helpers = {
        HASH_PREFIX_LENGTH: HASH_PREFIX_LENGTH,
        CATEGORIES: CATEGORIES,
        API_CATEGORIES: API_CATEGORIES,
        API_ACTION_TYPES: API_ACTION_TYPES,
        getCategoryAction: getCategoryAction,
        enabledCategories: enabledCategories,
        sha256Hex: sha256Hex,
        hashPrefix: hashPrefix,
        buildSkipSegmentsUrl: buildSkipSegmentsUrl,
        segmentsForVideo: segmentsForVideo,
        decorateSegments: decorateSegments,
        findActiveSegment: findActiveSegment,
        skipTarget: skipTarget
    };

    if (typeof module != 'undefined' && module.exports) module.exports = helpers;
    if (typeof ytTweaks == 'undefined') return;

    ytTweaks.sponsorBlockHelpers = helpers;

    ytTweaks.tweaks.push(function (settings) {
        if (!settings.sponsorBlock) return;
        if (!enabledCategories(settings).length) return;

        let video, player, segments = [], currentVideoId = null, requestId = 0;
        let mutedByUs = false, previouslyMuted = false;
        let unskipped = Object.create(null);
        let lastSkipped = null;
        let seeking = false;
        let autoSkipping = false;
        let notice, noticeTimer;

        ytTweaks.sheet.textContent += `
        .yttw-sb-marker {
          position: absolute;
          top: 0;
          height: 100%;
          pointer-events: none;
          opacity: 0.85;
          z-index: 35;
        }
        .yttw-sb-notice {
          pointer-events: none;
          color: #fff;
          font-size: 140%;
          position: absolute;
          top: 10%;
          left: 50%;
          transform: translateX(-50%);
          z-index: 999;
          background: rgba(0, 0, 0, 0.7);
          border-radius: 20px;
          padding: 8px 14px;
        }
        `;

        function getPlayerAndVideo() {
            player = document.querySelector('.html5-video-player');
            video = player?.querySelector('video.html5-main-video') || document.querySelector('video');
        }

        function isAdPlaying() {
            return !!document.querySelector('.html5-video-player.ad-showing, .ad-showing');
        }

        function restoreMute() {
            if (!mutedByUs || !video) return;
            video.muted = previouslyMuted;
            mutedByUs = false;
        }

        function showNotice(text) {
            getPlayerAndVideo();
            if (!player) return;
            if (!notice) {
                notice = document.createElement('div');
                notice.className = 'yttw-sb-notice';
            }
            notice.textContent = text;
            if (notice.parentElement != player) player.appendChild(notice);
            clearTimeout(noticeTimer);
            noticeTimer = setTimeout(function () { notice?.remove(); }, 1800);
        }

        let renderingMarkers = false;

        function renderMarkers() {
            if (renderingMarkers) return;
            const bar = document.querySelector('.ytp-progress-bar');
            if (!bar) return;
            renderingMarkers = true;
            try {
                bar.querySelectorAll('.yttw-sb-marker').forEach(function (el) { el.remove(); });
                const duration = Number(bar.getAttribute('aria-valuemax')) || video?.duration;
                if (!duration || !Number.isFinite(duration) || duration <= 0) return;

                for (const segment of segments) {
                    const config = categoryConfig(segment.category);
                    const marker = document.createElement('div');
                    marker.className = 'yttw-sb-marker';
                    const startPct = Math.max(0, Math.min(100, (segment.start / duration) * 100));
                    const endPct = Math.max(startPct, Math.min(100, ((segment.end || segment.start) / duration) * 100));
                    marker.style.left = startPct + '%';
                    marker.style.width = Math.max(endPct - startPct, 0.35) + '%';
                    marker.style.background = config?.color || '#00d400';
                    marker.title = segment.category;
                    bar.appendChild(marker);
                }
            } finally {
                renderingMarkers = false;
            }
        }

        function clearMarkers() {
            document.querySelectorAll('.yttw-sb-marker').forEach(function (el) { el.remove(); });
        }

        async function loadSegments(videoId) {
            const thisRequest = ++requestId;
            segments = [];
            unskipped = Object.create(null);
            lastSkipped = null;
            restoreMute();
            clearMarkers();
            if (!videoId) return;

            try {
                const prefix = await hashPrefix(videoId);
                const payload = await ytTweaks.fetchCommunityApi(buildSkipSegmentsUrl(prefix));
                if (thisRequest != requestId) return;
                segments = decorateSegments(segmentsForVideo(payload, videoId), settings);
                renderMarkers();
            } catch (error) {
                if (thisRequest != requestId) return;
                if (error && error.status == 404) segments = [];
            }
        }

        function onTimeUpdate() {
            getPlayerAndVideo();
            if (!video || !segments.length || isAdPlaying() || seeking) return;

            const time = video.currentTime;
            if (autoSkipping) autoSkipping = false;
            if (lastSkipped && (time < lastSkipped.start - 0.2 || time >= lastSkipped.end + 0.05)) {
                lastSkipped = null;
            }

            const skipSegment = findActiveSegment(segments, time, function (segment) {
                return segment.userAction == 'skip' && !unskipped[segment.UUID || segment.start];
            });

            if (skipSegment) {
                const target = skipTarget(skipSegment);
                if (skipSegment.category == 'poi_highlight' || skipSegment.actionType == 'poi') {
                    unskipped[skipSegment.UUID || skipSegment.start] = true;
                    if (Math.abs(time - skipSegment.start) > 0.2) {
                        autoSkipping = true;
                        video.currentTime = skipSegment.start;
                    }
                } else if (target > time) {
                    autoSkipping = true;
                    video.currentTime = target;
                    lastSkipped = skipSegment;
                    ytTweaks.getMessage('sb_skipped_segment').then(function (text) {
                        showNotice((text || 'Skipped') + ' (' + skipSegment.category + ')');
                    });
                }
                return;
            }

            const muteSegment = findActiveSegment(segments, time, function (segment) {
                return segment.userAction == 'mute';
            });

            if (muteSegment) {
                if (!mutedByUs) {
                    previouslyMuted = video.muted;
                    video.muted = true;
                    mutedByUs = true;
                }
            } else restoreMute();
        }

        function onSeeking() {
            seeking = true;
        }

        function onSeeked() {
            seeking = false;
            getPlayerAndVideo();
            if (!video) return;
            if (autoSkipping) {
                autoSkipping = false;
                onTimeUpdate();
                return;
            }
            const inside = findActiveSegment(segments, video.currentTime, function (segment) {
                return segment.userAction == 'skip';
            });
            if (inside) unskipped[inside.UUID || inside.start] = true;
            onTimeUpdate();
        }

        function bindVideo() {
            getPlayerAndVideo();
            if (!video || video.yttwSponsorBlockBound) return;
            video.yttwSponsorBlockBound = true;
            video.addEventListener('timeupdate', onTimeUpdate);
            video.addEventListener('seeking', onSeeking);
            video.addEventListener('seeked', onSeeked);
            video.addEventListener('loadedmetadata', renderMarkers);
        }

        function onNavigate() {
            const videoId = ytTweaks.getWatchVideoId();
            bindVideo();
            if (videoId == currentVideoId) {
                renderMarkers();
                return;
            }
            currentVideoId = videoId;
            loadSegments(videoId);
        }

        document.addEventListener('yt-navigate-finish', onNavigate);
        document.addEventListener('yt-player-updated', onNavigate);
        onNavigate();

        const observer = new MutationObserver(function () {
            bindVideo();
            if (!segments.length) return;
            const bar = document.querySelector('.ytp-progress-bar');
            if (bar && bar.querySelectorAll('.yttw-sb-marker').length != segments.length) renderMarkers();
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });

        function skipCurrentSegment() {
            getPlayerAndVideo();
            if (!video || !segments.length || isAdPlaying()) return false;

            const segment = findActiveSegment(segments, video.currentTime);
            if (!segment) return false;

            const target = skipTarget(segment);
            if (!(target > video.currentTime)) return false;

            video.currentTime = target;
            lastSkipped = segment;
            ytTweaks.getMessage('sb_skipped_segment').then(function (text) {
                showNotice((text || 'Skipped') + ' (' + segment.category + ')');
            });
            return true;
        }

        ytTweaks.sponsorBlock = {
            skipCurrentSegment: skipCurrentSegment,
            storageChanged() {
                requestId++;
                observer.disconnect();
                document.removeEventListener('yt-navigate-finish', onNavigate);
                document.removeEventListener('yt-player-updated', onNavigate);
                if (video) {
                    video.removeEventListener('timeupdate', onTimeUpdate);
                    video.removeEventListener('seeking', onSeeking);
                    video.removeEventListener('seeked', onSeeked);
                    video.removeEventListener('loadedmetadata', renderMarkers);
                    delete video.yttwSponsorBlockBound;
                }
                restoreMute();
                clearMarkers();
                notice?.remove();
                clearTimeout(noticeTimer);
            }
        };
    });
})();

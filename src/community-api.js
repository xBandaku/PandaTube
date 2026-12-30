(function () {
    const SPONSORBLOCK_CATEGORIES = [
        'sponsor',
        'selfpromo',
        'interaction',
        'intro',
        'outro',
        'preview',
        'hook',
        'music_offtopic',
        'filler',
        'poi_highlight',
        'exclusive_access'
    ];
    const SPONSORBLOCK_ACTION_TYPES = ['skip', 'mute', 'full', 'poi'];

    function isAllowedCommunityUrl(url) {
        let parsed;
        try {
            parsed = new URL(url);
        } catch {
            return false;
        }

        if (parsed.protocol != 'https:') return false;
        if (parsed.username || parsed.password || parsed.hash) return false;

        if (parsed.hostname == 'sponsor.ajay.app') {
            if (!/^\/api\/skipSegments\/[0-9a-f]{5,32}$/i.test(parsed.pathname)) return false;
            const keys = [...parsed.searchParams.keys()];
            if (keys.some(function (key) { return key != 'categories' && key != 'actionTypes'; })) return false;
            if (keys.length != 2) return false;

            let categories, actionTypes;
            try {
                categories = JSON.parse(parsed.searchParams.get('categories'));
                actionTypes = JSON.parse(parsed.searchParams.get('actionTypes'));
            } catch {
                return false;
            }

            if (!Array.isArray(categories) || !Array.isArray(actionTypes)) return false;
            if (categories.length != SPONSORBLOCK_CATEGORIES.length) return false;
            if (actionTypes.length != SPONSORBLOCK_ACTION_TYPES.length) return false;
            if (SPONSORBLOCK_CATEGORIES.some(function (category, i) { return categories[i] != category; })) return false;
            if (SPONSORBLOCK_ACTION_TYPES.some(function (actionType, i) { return actionTypes[i] != actionType; })) return false;
            return true;
        }

        if (parsed.hostname == 'returnyoutubedislikeapi.com') {
            if (parsed.pathname != '/votes') return false;
            const keys = [...parsed.searchParams.keys()];
            if (keys.length != 1 || keys[0] != 'videoId') return false;
            return /^[\w-]{11}$/.test(parsed.searchParams.get('videoId') || '');
        }

        return false;
    }

    function parseRequest(detail) {
        if (typeof detail == 'string') {
            try { return JSON.parse(detail); }
            catch { return null; }
        }
        return detail && typeof detail == 'object' ? detail : null;
    }

    function respond(payload) {
        const detail = JSON.stringify(payload);
        document.dispatchEvent(new CustomEvent('yttwCommunityResponse', {
            detail: function (data) { try { return cloneInto(data, window); } catch { return data; } }(detail)
        }));
    }

    async function handleCommunityRequest(e) {
        const request = parseRequest(e.detail);
        if (!request || typeof request.id != 'string' || typeof request.url != 'string') return;

        if (!isAllowedCommunityUrl(request.url)) {
            respond({ id: request.id, ok: false, status: 0, error: 'blocked' });
            return;
        }

        try {
            const response = await fetch(request.url, {
                method: 'GET',
                credentials: 'omit',
                cache: 'no-store',
                headers: { Accept: 'application/json' }
            });

            let data = null;
            const text = await response.text();
            if (text) {
                try { data = JSON.parse(text); }
                catch { data = null; }
            }

            respond({
                id: request.id,
                ok: response.ok,
                status: response.status,
                data: data
            });
        } catch (error) {
            respond({
                id: request.id,
                ok: false,
                status: 0,
                error: String(error && error.message || error)
            });
        }
    }

    const api = {
        SPONSORBLOCK_CATEGORIES: SPONSORBLOCK_CATEGORIES,
        SPONSORBLOCK_ACTION_TYPES: SPONSORBLOCK_ACTION_TYPES,
        isAllowedCommunityUrl: isAllowedCommunityUrl,
        handleCommunityRequest: handleCommunityRequest
    };

    if (typeof document != 'undefined' && document.addEventListener) {
        document.addEventListener('yttwCommunityRequest', handleCommunityRequest);
    }

    if (typeof module != 'undefined' && module.exports) module.exports = api;
    if (typeof globalThis != 'undefined') globalThis.PandaTubeCommunityApi = api;
})();

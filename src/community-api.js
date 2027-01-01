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
            if (/^\/api\/branding\/[0-9a-f]{4}$/.test(parsed.pathname)) return parsed.search == '';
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

    const RYD_TTL_MS = 10 * 60 * 1000;
    const SPONSORBLOCK_TTL_MS = 30 * 60 * 1000;
    const MAX_CACHE_ENTRIES = 64;
    const SESSION_CACHE_KEY = 'pandaTubeCommunityCache';
    const memoryCache = new Map();
    const inflight = new Map();
    const backoff = new Map();
    let hydrated = false;
    let hydratePromise = null;

    function ttlForUrl(url) {
        return String(url).includes('returnyoutubedislikeapi.com') ? RYD_TTL_MS : SPONSORBLOCK_TTL_MS;
    }

    function sessionArea() {
        try {
            return typeof chrome != 'undefined' && chrome.storage && chrome.storage.session ? chrome.storage.session : null;
        } catch {
            return null;
        }
    }

    function pruneCache(now) {
        for (const [key, entry] of memoryCache) {
            if (!entry || entry.expires <= now) memoryCache.delete(key);
        }
        while (memoryCache.size > MAX_CACHE_ENTRIES) {
            const oldest = memoryCache.keys().next().value;
            memoryCache.delete(oldest);
        }
    }

    function remember(url, result, now) {
        if (memoryCache.has(url)) memoryCache.delete(url);
        memoryCache.set(url, {
            expires: now + ttlForUrl(url),
            ok: result.ok,
            status: result.status,
            data: result.data
        });
        pruneCache(now);
    }

    function readMemory(url, now) {
        const entry = memoryCache.get(url);
        if (!entry) return null;
        if (entry.expires <= now) {
            memoryCache.delete(url);
            return null;
        }
        memoryCache.delete(url);
        memoryCache.set(url, entry);
        return { ok: entry.ok, status: entry.status, data: entry.data };
    }

    async function persistSession() {
        const area = sessionArea();
        if (!area) return;
        const payload = {};
        for (const [url, entry] of memoryCache) payload[url] = entry;
        try {
            await area.set({ [SESSION_CACHE_KEY]: payload });
        } catch { }
    }

    async function hydrateSession() {
        if (hydrated) return;
        if (hydratePromise) return hydratePromise;
        hydratePromise = (async function () {
            const area = sessionArea();
            if (area) {
                try {
                    const stored = await area.get(SESSION_CACHE_KEY);
                    const payload = stored && stored[SESSION_CACHE_KEY];
                    const now = Date.now();
                    if (payload && typeof payload == 'object') {
                        for (const url of Object.keys(payload)) {
                            const entry = payload[url];
                            if (!entry || typeof entry != 'object' || entry.expires <= now) continue;
                            if (!isAllowedCommunityUrl(url)) continue;
                            memoryCache.set(url, {
                                expires: entry.expires,
                                ok: !!entry.ok,
                                status: entry.status,
                                data: entry.data
                            });
                        }
                        pruneCache(now);
                    }
                } catch { }
            }
            hydrated = true;
        })();
        try {
            await hydratePromise;
        } finally {
            hydratePromise = null;
        }
    }

    function hostOf(url) {
        try { return new URL(url).hostname; }
        catch { return ''; }
    }

    function backoffDelayMs(response, failures) {
        let delay = Math.min(60000, 1000 * Math.pow(2, Math.max(0, failures - 1)));
        const header = response && response.headers && typeof response.headers.get == 'function' ? response.headers.get('Retry-After') : null;
        if (header) {
            const seconds = Number(header);
            if (Number.isFinite(seconds) && seconds >= 0) delay = Math.max(delay, seconds * 1000);
            else {
                const when = Date.parse(header);
                if (Number.isFinite(when)) delay = Math.max(delay, when - Date.now());
            }
        }
        return delay;
    }

    function noteBackoff(url, response) {
        const host = hostOf(url);
        const previous = backoff.get(host) || { failures: 0, until: 0 };
        const failures = previous.failures + 1;
        backoff.set(host, {
            failures: failures,
            until: Date.now() + backoffDelayMs(response, failures)
        });
    }

    function backoffActive(url) {
        const state = backoff.get(hostOf(url));
        return !!(state && state.until > Date.now());
    }

    function clearBackoff(url) {
        backoff.delete(hostOf(url));
    }

    async function fetchCommunity(url) {
        const response = await fetch(url, {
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

        const result = {
            ok: response.ok,
            status: response.status,
            data: data
        };

        if (response.status == 429) {
            noteBackoff(url, response);
            return result;
        }

        if (response.ok || response.status == 404) {
            clearBackoff(url);
            remember(url, result, Date.now());
            await persistSession();
        }

        return result;
    }

    async function loadCommunity(url) {
        await hydrateSession();
        const cached = readMemory(url, Date.now());
        if (cached) return cached;

        if (backoffActive(url)) {
            return { ok: false, status: 429, data: null, error: 'backoff' };
        }

        if (inflight.has(url)) return inflight.get(url);

        const pending = fetchCommunity(url).finally(function () {
            inflight.delete(url);
        });
        inflight.set(url, pending);
        return pending;
    }

    async function resetCommunityCache() {
        memoryCache.clear();
        inflight.clear();
        backoff.clear();
        hydrated = false;
        hydratePromise = null;
        const area = sessionArea();
        if (!area) return;
        try {
            if (typeof area.remove == 'function') await area.remove(SESSION_CACHE_KEY);
            else await area.set({ [SESSION_CACHE_KEY]: {} });
        } catch { }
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
            const result = await loadCommunity(request.url);
            respond({
                id: request.id,
                ok: result.ok,
                status: result.status,
                data: result.data,
                error: result.error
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
        handleCommunityRequest: handleCommunityRequest,
        resetCommunityCache: resetCommunityCache,
        RYD_TTL_MS: RYD_TTL_MS,
        SPONSORBLOCK_TTL_MS: SPONSORBLOCK_TTL_MS,
        MAX_CACHE_ENTRIES: MAX_CACHE_ENTRIES
    };

    if (typeof document != 'undefined' && document.addEventListener) {
        document.addEventListener('yttwCommunityRequest', handleCommunityRequest);
    }

    if (typeof module != 'undefined' && module.exports) module.exports = api;
    if (typeof globalThis != 'undefined') globalThis.PandaTubeCommunityApi = api;
})();

import { applyUiTheme } from '../options/polish/ui-theme.js';

export const FEATURE_TOGGLES = [
    { id: 'hideShortsEverywhere', label: 'popup_hide_shorts_everywhere' },
    { id: 'channelBlocker', label: 'popup_channel_blocker' },
    { id: 'keywordBlocker', label: 'popup_keyword_blocker' },
    { id: 'sponsorBlock', label: 'popup_sponsorblock' },
    { id: 'returnYoutubeDislike', label: 'popup_return_youtube_dislike' },
    { id: 'autoMaxQuality', label: 'popup_auto_max_quality' },
    { id: 'volumeLeveling', label: 'popup_volume_leveling' },
    { id: 'autoFullscreen', label: 'popup_auto_fullscreen' },
    { id: 'autoTheaterMode', label: 'popup_auto_theater' }
];

export const PAUSE_SITES_KEY = 'pausedSites';
export const DEFAULT_PAUSE_HOST = 'www.youtube.com';
export const LIVE_TOGGLE_IDS = FEATURE_TOGGLES.map(function (toggle) { return toggle.id; });

export function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function normalizePausedSites(value) {
    if (!isPlainObject(value)) return {};
    const next = {};
    for (const [host, paused] of Object.entries(value)) {
        if (typeof host === 'string' && host && paused === true) next[host] = true;
    }
    return next;
}

export function isHostPaused(settings, host = DEFAULT_PAUSE_HOST) {
    const pausedSites = normalizePausedSites(settings?.[PAUSE_SITES_KEY]);
    return pausedSites[host] === true;
}

export function withHostPaused(pausedSites, host, paused) {
    const next = normalizePausedSites(pausedSites);
    if (paused) next[host] = true;
    else delete next[host];
    return next;
}

export function readToggleState(settings = {}, host = DEFAULT_PAUSE_HOST) {
    const state = { pauseAll: isHostPaused(settings, host) };
    for (const toggle of FEATURE_TOGGLES) {
        state[toggle.id] = settings[toggle.id] === true;
    }
    return state;
}

export function featureWrite(id, checked) {
    if (!LIVE_TOGGLE_IDS.includes(id)) return null;
    return { [id]: checked === true };
}

export function pauseWrite(settings, host, paused) {
    return {
        [PAUSE_SITES_KEY]: withHostPaused(settings?.[PAUSE_SITES_KEY], host, paused === true)
    };
}

export function localizePopup(root, getMessage) {
    if (!root || typeof getMessage !== 'function') return;
    const lang = getMessage('locale_lang');
    const dir = getMessage('locale_dir');
    if (lang) root.documentElement.lang = lang;
    if (dir) root.body.dir = dir;

    for (const el of root.querySelectorAll('[data-i18n]')) {
        const message = getMessage(el.getAttribute('data-i18n'));
        if (message) el.textContent = message;
    }
}

export function applyToggleState(root, state) {
    const pause = root.getElementById('pauseAll');
    if (pause) pause.checked = state.pauseAll === true;

    for (const toggle of FEATURE_TOGGLES) {
        const input = root.getElementById(toggle.id);
        if (input) input.checked = state[toggle.id] === true;
    }
}

export function setReloadHint(root, visible) {
    const hint = root.getElementById('reloadHint');
    if (hint) hint.hidden = !visible;
}

export async function initPopup(root = document, api = globalThis.chrome) {
    if (!root?.getElementById?.('popupRoot') || !api?.storage?.local) return null;

    localizePopup(root, function (key) { return api.i18n.getMessage(key); });

    const host = DEFAULT_PAUSE_HOST;
    let settings = await api.storage.local.get();
    applyUiTheme(root.documentElement, settings);
    applyToggleState(root, readToggleState(settings, host));

    root.getElementById('quickToggles')?.addEventListener('change', async function (event) {
        const input = event.target;
        if (!input || input.type !== 'checkbox') return;

        if (input.id === 'pauseAll') {
            const write = pauseWrite(settings, host, input.checked);
            settings = { ...settings, ...write };
            await api.storage.local.set(write);
            setReloadHint(root, true);
            return;
        }

        const write = featureWrite(input.id, input.checked);
        if (!write) return;
        settings = { ...settings, ...write };
        await api.storage.local.set(write);
        setReloadHint(root, false);
    });

    root.getElementById('openOptions')?.addEventListener('click', function (event) {
        event.preventDefault();
        api.runtime.openOptionsPage();
    });

    api.storage.onChanged?.addListener(function (changes, area) {
        if (area && area !== 'local') return;
        const next = { ...settings };
        for (const [key, change] of Object.entries(changes || {})) {
            if (change && Object.prototype.hasOwnProperty.call(change, 'newValue')) next[key] = change.newValue;
            else delete next[key];
        }
        settings = next;
        applyUiTheme(root.documentElement, settings);
        applyToggleState(root, readToggleState(settings, host));
    });

    root.getElementById('pauseAll')?.focus();
    return { host, settings };
}

if (typeof document !== 'undefined' && document.getElementById?.('popupRoot') && globalThis.chrome?.storage?.local) {
    initPopup();
}

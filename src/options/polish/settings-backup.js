export const BACKUP_SCHEMA = 'pandatube-settings';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
export const WATCH_PROGRESS_HISTORY_KEY = 'watchProgressHistory';

const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

export function omitWatchProgressHistory(settings) {
    const next = cloneJson(settings && isPlainObject(settings) ? settings : {});
    delete next[WATCH_PROGRESS_HISTORY_KEY];
    return next;
}

export function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function catalogFromHtml(html) {
    const catalog = {};
    const source = String(html || '');
    const tagRe = /<(input|button|textarea)\b([^>]*)>/gi;
    let match;

    while ((match = tagRe.exec(source))) {
        const tag = match[1].toLowerCase();
        const attrs = match[2];
        const id = readAttr(attrs, 'id');
        if (!id || BLOCKED_KEYS.has(id)) continue;

        if (tag === 'textarea') {
            catalog[id] = 'string';
            continue;
        }

        if (tag === 'input') {
            const type = (readAttr(attrs, 'type') || 'text').toLowerCase();
            const is = readAttr(attrs, 'is');
            if (type === 'checkbox') catalog[id] = 'boolean';
            else if (type === 'number' || is === 'number-box') catalog[id] = 'number';
            else if (type === 'text' || type === 'search' || !readAttr(attrs, 'type')) {
                catalog[id] = id === 'ylspPage' ? 'endpoint' : 'string';
            }
            continue;
        }

        const is = readAttr(attrs, 'is');
        if (is === 'select-button' || is === 'color-picker' || is === 'set-hotkey') catalog[id] = 'string';
        else if (is === 'list-button') catalog[id] = id === 'blockedKeywords' ? 'keywordList' : 'list';
    }

    addBuiltinCatalogKeys(catalog);
    return catalog;
}

export function catalogFromDocument(root = document) {
    const catalog = {};
    addBuiltinCatalogKeys(catalog);

    for (const el of root.querySelectorAll('[id]')) {
        if (!el.id || BLOCKED_KEYS.has(el.id)) continue;

        if (el.matches('input[type="checkbox"]')) catalog[el.id] = 'boolean';
        else if (el.matches('input[type="number"], input[is="number-box"]')) catalog[el.id] = 'number';
        else if (el.matches('textarea, input[type="text"]')) catalog[el.id] = el.id === 'ylspPage' ? 'endpoint' : 'string';
        else if (el.matches('[is="select-button"], [is="color-picker"], [is="set-hotkey"]')) catalog[el.id] = 'string';
        else if (el.matches('[is="list-button"]')) catalog[el.id] = el.id === 'blockedKeywords' ? 'keywordList' : 'list';
    }

    return catalog;
}

export function createBackup(settings, extras = {}) {
    const cloned = omitWatchProgressHistory(settings);
    return {
        schema: BACKUP_SCHEMA,
        version: BACKUP_VERSION,
        exportedAt: extras.exportedAt || new Date().toISOString(),
        settings: cloned,
        blockLists: extractBlockLists(cloned)
    };
}

export function serializeBackup(settings, extras) {
    return JSON.stringify(createBackup(settings, extras), null, 2);
}

export function parseBackup(text, catalog = {}) {
    if (typeof text !== 'string') {
        return fail('malformed');
    }

    if (text.length > MAX_BACKUP_BYTES) {
        return fail('too_large');
    }

    const trimmed = text.replace(/^\uFEFF/, '').trim();
    if (!trimmed) return fail('malformed');

    let data;
    try {
        data = JSON.parse(trimmed);
    } catch {
        return fail('malformed');
    }

    if (!isPlainObject(data)) return fail('malformed');

    const extracted = extractSettings(data);
    if (!extracted.ok) return extracted;

    return validateSettings(extracted.settings, catalog, extracted.meta);
}

export function previewBackup(parsed, currentSettings = {}) {
    if (!parsed?.ok) return parsed;

    const changes = [];
    for (const [key, value] of Object.entries(parsed.settings)) {
        const previous = currentSettings[key];
        if (!sameValue(previous, value)) {
            changes.push({ key, from: previous, to: value });
        }
    }

    return {
        ...parsed,
        changes,
        changeCount: changes.length
    };
}

export function mergeImportedSettings(currentSettings, importedSettings) {
    const next = cloneJson(isPlainObject(currentSettings) ? currentSettings : {});
    if (!isPlainObject(importedSettings)) return next;

    for (const [key, value] of Object.entries(importedSettings)) {
        if (BLOCKED_KEYS.has(key)) continue;
        next[key] = cloneJson(value);
    }

    return next;
}

function extractSettings(data) {
    if ('schema' in data && typeof data.schema !== 'string') return fail('unknown_type');
    if ('version' in data && typeof data.version !== 'number') return fail('unknown_type');
    if ('settings' in data && !isPlainObject(data.settings)) return fail('unknown_type');

    if (isPlainObject(data.settings)) {
        return {
            ok: true,
            settings: mergeBlockLists(data.settings, data.blockLists),
            meta: {
                schema: typeof data.schema === 'string' ? data.schema : BACKUP_SCHEMA,
                version: typeof data.version === 'number' ? data.version : BACKUP_VERSION,
                legacy: false
            }
        };
    }

    if ('schema' in data || 'version' in data) return fail('malformed');

    return {
        ok: true,
        settings: mergeBlockLists(data, data.blockLists),
        meta: {
            schema: null,
            version: null,
            legacy: true
        }
    };
}

function validateSettings(rawSettings, catalog, meta) {
    const settings = {};
    const ignoredKeys = [];
    const typeErrors = [];

    for (const [key, value] of Object.entries(rawSettings)) {
        if (BLOCKED_KEYS.has(key)) {
            ignoredKeys.push(key);
            continue;
        }

        if (!Object.prototype.hasOwnProperty.call(catalog, key)) {
            ignoredKeys.push(key);
            continue;
        }

        const expected = catalog[key];
        const coerced = coerceValue(expected, value);
        if (!coerced.ok) {
            typeErrors.push({ key, expected, actual: describeType(value) });
            continue;
        }

        settings[key] = coerced.value;
    }

    if (typeErrors.length) {
        return {
            ok: false,
            error: 'unknown_type',
            typeErrors,
            ignoredKeys
        };
    }

    return {
        ok: true,
        settings,
        ignoredKeys,
        appliedCount: Object.keys(settings).length,
        meta
    };
}

function coerceValue(expected, value) {
    if (expected === 'boolean') {
        return typeof value === 'boolean' ? { ok: true, value } : { ok: false };
    }

    if (expected === 'number') {
        if (typeof value === 'number' && Number.isFinite(value)) return { ok: true, value };
        if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
            return { ok: true, value: Number(value) };
        }
        return { ok: false };
    }

    if (expected === 'string') {
        return typeof value === 'string' ? { ok: true, value } : { ok: false };
    }

    if (expected === 'endpoint') {
        if (typeof value === 'string' || isPlainObject(value)) {
            return isJsonSafe(value) ? { ok: true, value: cloneJson(value) } : { ok: false };
        }
        return { ok: false };
    }

    if (expected === 'filters') {
        return isPlainObject(value) && isJsonSafe(value) ? { ok: true, value: cloneJson(value) } : { ok: false };
    }

    if (expected === 'list') {
        if (typeof value === 'string' || Array.isArray(value) || isPlainObject(value)) {
            if (Array.isArray(value) && value.some(item => typeof item !== 'string')) return { ok: false };
            if (isPlainObject(value)) {
                for (const item of Object.values(value)) {
                    if (typeof item !== 'number' && typeof item !== 'string') return { ok: false };
                }
            }
            return { ok: true, value: cloneJson(value) };
        }
        return { ok: false };
    }

    if (expected === 'keywordList') {
        return coerceKeywordList(value);
    }

    return isJsonSafe(value) ? { ok: true, value: cloneJson(value) } : { ok: false };
}

function isJsonSafe(value) {
    if (value === null) return true;
    const type = typeof value;
    if (type === 'string' || type === 'boolean') return true;
    if (type === 'number') return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(isJsonSafe);
    if (isPlainObject(value)) return Object.values(value).every(isJsonSafe);
    return false;
}

function cloneJson(value) {
    return JSON.parse(JSON.stringify(value));
}

function sameValue(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

function describeType(value) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
}

function fail(error) {
    return { ok: false, error };
}

function addBuiltinCatalogKeys(catalog) {
    catalog.customCss = 'string';
    catalog.customJs = 'string';
    catalog.enablePandaTubeUiTheme = 'boolean';
    catalog.enableSettingsFileBackup = 'boolean';
    catalog.enableImportPreview = 'boolean';
    catalog.pandaTubeAccentColor = 'string';
    catalog.ylspPage = 'endpoint';
    catalog.videoFilters = 'filters';
    catalog.perChannelOverrides = 'filters';
    catalog.pausedSites = 'filters';
}

function extractBlockLists(settings) {
    const lists = {};
    if (Array.isArray(settings.blockedChannels)) lists.blockedChannels = cloneJson(settings.blockedChannels);
    if (Array.isArray(settings.blockedKeywords)) lists.blockedKeywords = cloneJson(settings.blockedKeywords);
    return lists;
}

function mergeBlockLists(settings, blockLists) {
    const next = isPlainObject(settings) ? { ...settings } : {};
    if (!isPlainObject(blockLists)) return next;
    if (!('blockedChannels' in next) && 'blockedChannels' in blockLists) next.blockedChannels = blockLists.blockedChannels;
    if (!('blockedKeywords' in next) && 'blockedKeywords' in blockLists) next.blockedKeywords = blockLists.blockedKeywords;
    return next;
}

function coerceKeywordList(value) {
    if (typeof value === 'string') return { ok: true, value };
    if (!Array.isArray(value)) return { ok: false };

    const entries = [];
    for (const item of value) {
        if (typeof item === 'string') {
            entries.push(item);
            continue;
        }
        if (!isPlainObject(item)) return { ok: false };
        const text = item.text ?? item.keyword ?? item.pattern;
        if (typeof text !== 'string') return { ok: false };
        const mode = item.mode == null ? 'substring' : item.mode;
        if (mode !== 'substring' && mode !== 'word' && mode !== 'regex') return { ok: false };
        entries.push({ text, mode });
    }

    return { ok: true, value: entries };
}

function readAttr(attrs, name) {
    const re = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
    const match = attrs.match(re);
    return match ? (match[2] ?? match[3] ?? match[4] ?? '') : '';
}

(function (root) {
    const SHORTCUT_IDS = [
        'shortcutSpeedUp',
        'shortcutSpeedDown',
        'shortcutSpeedReset',
        'shortcutToggleTheater',
        'shortcutSkipSponsorBlock',
        'shortcutToggleVolumeLeveling'
    ];

    const DEFAULT_SHORTCUTS = {
        shortcutSpeedUp: 'AltLeft+Equal',
        shortcutSpeedDown: 'AltLeft+Minus',
        shortcutSpeedReset: 'AltLeft+Digit0',
        shortcutToggleTheater: 'AltLeft+KeyT',
        shortcutSkipSponsorBlock: 'AltLeft+KeyS',
        shortcutToggleVolumeLeveling: 'AltLeft+KeyV'
    };

    const SPEED_STEP = 0.25;

    const YOUTUBE_MAIN_KEYS = new Set([
        'Space', 'KeyK', 'KeyJ', 'KeyL', 'KeyM', 'KeyF', 'KeyT', 'KeyI', 'KeyC',
        'Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9',
        'Numpad0', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8', 'Numpad9',
        'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
        'Home', 'End', 'Comma', 'Period', 'Slash', 'Escape'
    ]);

    const YOUTUBE_SHIFT_KEYS = new Set(['Period', 'Comma', 'KeyN', 'KeyP', 'Slash']);

    const MODIFIER_PREFIXES = ['Shift', 'Control', 'Alt', 'Meta'];

    const CODE_LABELS = {
        Equal: '=',
        Minus: '-',
        Digit0: '0',
        Digit1: '1',
        Digit2: '2',
        Digit3: '3',
        Digit4: '4',
        Digit5: '5',
        Digit6: '6',
        Digit7: '7',
        Digit8: '8',
        Digit9: '9',
        Space: 'Space',
        Comma: ',',
        Period: '.',
        Slash: '/',
        Escape: 'Esc',
        ArrowLeft: 'Left',
        ArrowRight: 'Right',
        ArrowUp: 'Up',
        ArrowDown: 'Down'
    };

    function isModifierCode(code) {
        return MODIFIER_PREFIXES.some(function (prefix) { return String(code || '').startsWith(prefix); });
    }

    function parseBinding(binding) {
        return String(binding || '').split('+').map(function (part) { return part.trim(); }).filter(Boolean);
    }

    function modifiersOf(parts) {
        return {
            shift: parts.some(function (part) { return part.startsWith('Shift'); }),
            ctrl: parts.some(function (part) { return part.startsWith('Control'); }),
            alt: parts.some(function (part) { return part.startsWith('Alt'); }),
            meta: parts.some(function (part) { return part.startsWith('Meta'); })
        };
    }

    function mainKey(parts) {
        for (let i = parts.length - 1; i >= 0; i--) {
            if (!isModifierCode(parts[i])) return parts[i];
        }
        return '';
    }

    function normalizeBinding(binding) {
        const parts = parseBinding(binding);
        const modifiers = [];
        const keys = [];
        for (const part of parts) {
            if (isModifierCode(part)) {
                if (!modifiers.includes(part)) modifiers.push(part);
            } else if (!keys.includes(part)) {
                keys.push(part);
            }
        }
        modifiers.sort();
        return modifiers.concat(keys).join('+');
    }

    function formatBinding(binding, disabledLabel) {
        const parts = parseBinding(binding);
        if (!parts.length) return disabledLabel || 'Off';
        return parts.map(function (part) {
            if (part.startsWith('Alt')) return 'Alt';
            if (part.startsWith('Control')) return 'Ctrl';
            if (part.startsWith('Shift')) return 'Shift';
            if (part.startsWith('Meta')) return 'Meta';
            if (CODE_LABELS[part]) return CODE_LABELS[part];
            if (part.startsWith('Key')) return part.slice(3);
            if (part.startsWith('Numpad')) return 'Num' + part.slice(6);
            return part;
        }).join(' + ');
    }

    function bindingFromEvent(event) {
        const parts = [];
        if (event.ctrlKey) parts.push(event.code === 'ControlRight' ? 'ControlRight' : 'ControlLeft');
        if (event.altKey) parts.push(event.code === 'AltRight' ? 'AltRight' : 'AltLeft');
        if (event.shiftKey) parts.push(event.code === 'ShiftRight' ? 'ShiftRight' : 'ShiftLeft');
        if (event.metaKey) parts.push(event.code === 'MetaRight' ? 'MetaRight' : 'MetaLeft');
        if (event.code && !isModifierCode(event.code)) parts.push(event.code);
        return parts.join('+');
    }

    function isTypingTarget(target) {
        if (!target) return false;
        if (target.isContentEditable) return true;
        const tag = String(target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
        if (typeof target.closest === 'function' && target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) {
            return true;
        }
        if (target.attributes && target.attributes.placeholder) return true;
        return false;
    }

    function youtubeConflict(binding) {
        const parts = parseBinding(binding);
        const key = mainKey(parts);
        if (!key) return null;
        const mods = modifiersOf(parts);
        if (mods.ctrl || mods.alt || mods.meta) return null;
        if (mods.shift) {
            return YOUTUBE_SHIFT_KEYS.has(key) ? { type: 'youtube', binding: normalizeBinding(binding), key: key } : null;
        }
        return YOUTUBE_MAIN_KEYS.has(key) ? { type: 'youtube', binding: normalizeBinding(binding), key: key } : null;
    }

    function collectPandaTubeBindings(settings, extras) {
        const used = [];
        const source = settings && typeof settings === 'object' ? settings : {};

        for (const [key, value] of Object.entries(source)) {
            if (SHORTCUT_IDS.includes(key)) continue;
            if (typeof value === 'string' && value && /Hotkey$/i.test(key)) {
                used.push({ id: key, binding: value });
            } else if (value && typeof value === 'object' && !Array.isArray(value) && /Hotkeys$/i.test(key)) {
                for (const binding of Object.keys(value)) {
                    if (binding) used.push({ id: key, binding: binding });
                }
            }
        }

        for (const id of SHORTCUT_IDS) {
            const binding = resolveShortcutBinding(source, id);
            if (binding) used.push({ id: id, binding: binding });
        }

        if (Array.isArray(extras)) {
            for (const item of extras) {
                if (item && item.binding) used.push(item);
            }
        }

        return used;
    }

    function findConflict(binding, options) {
        const opts = options || {};
        const normalized = normalizeBinding(binding);
        if (!normalized) return null;

        const youtube = youtubeConflict(normalized);
        if (youtube) return youtube;

        const used = collectPandaTubeBindings(opts.settings, opts.extras);
        for (const item of used) {
            if (opts.ignoreId && item.id === opts.ignoreId) continue;
            if (normalizeBinding(item.binding) === normalized) {
                return { type: 'pandatube', binding: normalized, id: item.id };
            }
        }

        return null;
    }

    function resolveShortcutBinding(settings, id) {
        const source = settings && typeof settings === 'object' ? settings : {};
        if (Object.prototype.hasOwnProperty.call(source, id)) return source[id] || '';
        return DEFAULT_SHORTCUTS[id] || '';
    }

    function resolveAllShortcuts(settings) {
        const resolved = {};
        for (const id of SHORTCUT_IDS) resolved[id] = resolveShortcutBinding(settings, id);
        return resolved;
    }

    function defaultShortcutSettings() {
        return Object.assign({ enableKeyboardShortcuts: false }, DEFAULT_SHORTCUTS);
    }

    const api = {
        SHORTCUT_IDS: SHORTCUT_IDS,
        DEFAULT_SHORTCUTS: DEFAULT_SHORTCUTS,
        SPEED_STEP: SPEED_STEP,
        YOUTUBE_MAIN_KEYS: YOUTUBE_MAIN_KEYS,
        parseBinding: parseBinding,
        normalizeBinding: normalizeBinding,
        formatBinding: formatBinding,
        bindingFromEvent: bindingFromEvent,
        isTypingTarget: isTypingTarget,
        youtubeConflict: youtubeConflict,
        collectPandaTubeBindings: collectPandaTubeBindings,
        findConflict: findConflict,
        resolveShortcutBinding: resolveShortcutBinding,
        resolveAllShortcuts: resolveAllShortcuts,
        defaultShortcutSettings: defaultShortcutSettings
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.pandaTubeShortcuts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

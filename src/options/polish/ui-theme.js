export const THEME_STORAGE_KEYS = {
    enabled: 'enablePandaTubeUiTheme',
    accent: 'pandaTubeAccentColor'
};

export const DEFAULT_ACCENT_COLOR = 'hsla(0, 72%, 51%, 1)';
export const DEFAULT_THEME_ENABLED = true;

const ACCENT_PATTERN = /^hsla?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*(?:,\s*(\d+(?:\.\d+)?)\s*)?\)$/i;
const HEX_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isThemeEnabled(stored = {}) {
    if (!Object.prototype.hasOwnProperty.call(stored, THEME_STORAGE_KEYS.enabled)) {
        return DEFAULT_THEME_ENABLED;
    }
    return stored[THEME_STORAGE_KEYS.enabled] !== false;
}

export function normalizeAccentColor(value) {
    if (typeof value !== 'string') return DEFAULT_ACCENT_COLOR;
    const trimmed = value.trim();
    if (ACCENT_PATTERN.test(trimmed) || HEX_PATTERN.test(trimmed)) return trimmed;
    return DEFAULT_ACCENT_COLOR;
}

export function resolveThemeSettings(stored = {}) {
    return {
        enabled: isThemeEnabled(stored),
        accent: normalizeAccentColor(stored[THEME_STORAGE_KEYS.accent] ?? DEFAULT_ACCENT_COLOR)
    };
}

export function applyUiTheme(root, stored = {}) {
    if (!root) return resolveThemeSettings(stored);

    const theme = resolveThemeSettings(stored);
    root.classList.toggle('pandaTubeTheme', theme.enabled);

    if (theme.enabled) {
        root.style.setProperty('--accent', theme.accent);
        root.style.setProperty('--panda-accent', theme.accent);
    } else {
        root.style.removeProperty('--accent');
        root.style.removeProperty('--panda-accent');
    }

    return theme;
}

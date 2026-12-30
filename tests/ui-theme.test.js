const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const {
    DEFAULT_ACCENT_COLOR,
    applyUiTheme,
    isThemeEnabled,
    normalizeAccentColor,
    resolveThemeSettings
} = require('../src/options/polish/ui-theme.js');

function createRoot() {
    const classes = new Set();
    const props = new Map();
    return {
        classList: {
            toggle(name, force) {
                if (force) classes.add(name);
                else classes.delete(name);
            },
            contains(name) {
                return classes.has(name);
            }
        },
        style: {
            setProperty(name, value) {
                props.set(name, value);
            },
            removeProperty(name) {
                props.delete(name);
            },
            getPropertyValue(name) {
                return props.get(name) || '';
            }
        }
    };
}

describe('PandaTube UI theme setting', () => {
    it('defaults to the PandaTube theme and panda red accent', () => {
        const theme = resolveThemeSettings({});
        assert.equal(theme.enabled, true);
        assert.equal(theme.accent, DEFAULT_ACCENT_COLOR);
        assert.equal(isThemeEnabled({}), true);
    });

    it('can be turned off and restores the original options look', () => {
        const root = createRoot();
        applyUiTheme(root, { enablePandaTubeUiTheme: true, pandaTubeAccentColor: DEFAULT_ACCENT_COLOR });
        assert.equal(root.classList.contains('pandaTubeTheme'), true);
        assert.equal(root.style.getPropertyValue('--accent'), DEFAULT_ACCENT_COLOR);

        applyUiTheme(root, { enablePandaTubeUiTheme: false });
        assert.equal(root.classList.contains('pandaTubeTheme'), false);
        assert.equal(root.style.getPropertyValue('--accent'), '');
        assert.equal(isThemeEnabled({ enablePandaTubeUiTheme: false }), false);
    });

    it('uses a user-selected accent color and falls back when the value is invalid', () => {
        assert.equal(normalizeAccentColor('hsla(140, 40%, 40%, 1)'), 'hsla(140, 40%, 40%, 1)');
        assert.equal(normalizeAccentColor('#2e7d4f'), '#2e7d4f');
        assert.equal(normalizeAccentColor('javascript:alert(1)'), DEFAULT_ACCENT_COLOR);
        assert.equal(normalizeAccentColor({ toString: () => 'red' }), DEFAULT_ACCENT_COLOR);

        const root = createRoot();
        const theme = applyUiTheme(root, {
            enablePandaTubeUiTheme: true,
            pandaTubeAccentColor: 'hsla(210, 80%, 50%, 1)'
        });
        assert.equal(theme.accent, 'hsla(210, 80%, 50%, 1)');
        assert.equal(root.style.getPropertyValue('--accent'), 'hsla(210, 80%, 50%, 1)');
    });
});

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const {
    isHostPaused,
    normalizePausedSites,
    withHostPaused
} = require('../src/popup/popup.js');
const { bootPopup, checkbox, readSrc, toggleCheckbox } = require('./helpers/popup');
const { catalogFromHtml } = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish');

describe('popup pause-all and live apply', function () {
    it('stores pause-all per site without changing feature keys', async function () {
        const { document, mock } = await bootPopup({
            hideShortsEverywhere: true,
            pausedSites: { 'www.youtube.com': true }
        });

        assert.equal(checkbox(document, 'pauseAll').checked, true);
        assert.equal(checkbox(document, 'hideShortsEverywhere').checked, true);

        await toggleCheckbox(document, 'pauseAll', false);
        assert.deepEqual(mock.store.pausedSites, {});
        assert.equal(mock.store.hideShortsEverywhere, true);

        await toggleCheckbox(document, 'pauseAll', true);
        assert.deepEqual(mock.store.pausedSites, { 'www.youtube.com': true });
        assert.equal(document.getElementById('reloadHint').hidden, false);
    });

    it('normalizes paused site maps and reports host pause state', function () {
        assert.deepEqual(normalizePausedSites(null), {});
        assert.deepEqual(normalizePausedSites({ 'www.youtube.com': true, other: false }), {
            'www.youtube.com': true
        });
        assert.equal(isHostPaused({ pausedSites: { 'www.youtube.com': true } }), true);
        assert.equal(isHostPaused({ pausedSites: { 'example.com': true } }), false);
        assert.deepEqual(withHostPaused({ 'www.youtube.com': true }, 'www.youtube.com', false), {});
    });

    it('adds pausedSites to the export and import catalog', async function () {
        const catalog = await loadExtensionCatalog();
        assert.equal(catalog.pausedSites, 'filters');
        assert.equal(catalogFromHtml('').pausedSites, 'filters');
        assert.equal(catalog.hideShortsEverywhere, 'boolean');
        assert.equal(catalog.sponsorBlock, 'boolean');
    });

    it('skips applying tweaks on a paused YouTube host', function () {
        const main = readSrc('main.js');
        assert.match(main, /pausedSites/);
        assert.match(main, /function isSitePaused/);
        assert.match(main, /if \(isSitePaused\(settings\)\) return;/);

        const applied = [];
        const context = {
            location: { hostname: 'www.youtube.com' },
            ytTweaks: {
                tweaks: [function (settings) { applied.push(settings.hideShortsEverywhere === true); }]
            }
        };
        vm.createContext(context);
        vm.runInContext(`
            function isSitePaused(settings) {
                const pausedSites = settings?.pausedSites;
                return !!(pausedSites && typeof pausedSites == 'object' && pausedSites[location.hostname] === true);
            }
            function initTweaks(settings) {
                if (isSitePaused(settings)) return;
                for (const func of ytTweaks.tweaks) func(settings);
            }
        `, context);

        context.initTweaks({ hideShortsEverywhere: true, pausedSites: { 'www.youtube.com': true } });
        context.initTweaks({ hideShortsEverywhere: true, pausedSites: { 'www.youtube.com': 'false' } });
        context.initTweaks({ hideShortsEverywhere: true, pausedSites: {} });
        assert.deepEqual(applied, [true, true]);
        assert.match(main, /pausedSites\[location\.hostname\] === true/);
    });

    it('reuses the existing live storage bridge for open YouTube tabs', function () {
        const storage = readSrc('storage.js');
        const main = readSrc('main.js');
        assert.match(storage, /chrome\.storage\.onChanged/);
        assert.match(storage, /yttwStorageChanged/);
        assert.match(main, /yttwStorageChanged/);
        assert.match(main, /initTweaks\(e\.detail\.settings\)/);
    });

    it('shows a reload hint after pause-all and keeps live feature toggles quiet', async function () {
        const { document } = await bootPopup({});
        assert.equal(document.getElementById('reloadHint').hidden, true);

        await toggleCheckbox(document, 'hideShortsEverywhere', true);
        assert.equal(document.getElementById('reloadHint').hidden, true);

        await toggleCheckbox(document, 'pauseAll', true);
        assert.equal(document.getElementById('reloadHint').hidden, false);
        assert.match(document.getElementById('reloadHint').textContent, /Reload open YouTube tabs/);
    });

    it('applies pause-all through a jsdom YouTube document storage change', function () {
        const hideShorts = readSrc('tweaks/cleanup-hide-shorts.js');
        const dom = new JSDOM('<!doctype html><html><body></body></html>', {
            url: 'https://www.youtube.com/',
            runScripts: 'outside-only'
        });
        const context = dom.getInternalVMContext();
        context.ytTweaks = { tweaks: [], sheet: { textContent: '' } };
        vm.runInContext(hideShorts, context);

        function apply(settings) {
            context.ytTweaks.sheet.textContent = '';
            const pausedSites = settings?.pausedSites;
            if (pausedSites && pausedSites[context.location.hostname]) return;
            for (const tweak of context.ytTweaks.tweaks) tweak(settings);
        }

        apply({ hideShortsEverywhere: true });
        assert.match(context.ytTweaks.sheet.textContent, /display: none/);

        apply({ hideShortsEverywhere: true, pausedSites: { 'www.youtube.com': true } });
        assert.equal(context.ytTweaks.sheet.textContent, '');
    });
});

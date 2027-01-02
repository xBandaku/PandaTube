'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { buildAll } = require('../scripts/build');
const { listZipEntries } = require('../scripts/zip');
const { ROOT, readJson, readText } = require('./helpers/distribution');

test('build writes chrome, edge, and firefox directories and zips', () => {
    const results = buildAll();
    assert.deepEqual(results.map((result) => result.target), ['chrome', 'edge', 'firefox']);

    for (const target of ['chrome', 'edge', 'firefox']) {
        const dir = path.join(ROOT, 'dist', target);
        const zip = path.join(ROOT, 'dist', `pandatube-${target}.zip`);
        assert.equal(fs.existsSync(path.join(dir, 'manifest.json')), true);
        assert.equal(fs.existsSync(path.join(dir, 'options', 'options.html')), true);
        assert.equal(fs.existsSync(path.join(dir, 'icons', 'icon-128.png')), true);
        assert.equal(fs.existsSync(zip), true);
        assert.equal(fs.statSync(zip).size > 0, true);

        const entries = listZipEntries(zip);
        const names = entries.map((entry) => entry.name);
        assert.equal(names.includes('manifest.json'), true);
        assert.equal(names.some((name) => name.startsWith('dist/')), false);
        const zippedManifest = JSON.parse(entries.find((entry) => entry.name === 'manifest.json').data.toString('utf8'));
        const diskManifest = readJson(`dist/${target}/manifest.json`);
        assert.deepEqual(zippedManifest, diskManifest);
    }
});

test('chrome and edge builds omit gecko settings', () => {
    buildAll();
    for (const target of ['chrome', 'edge']) {
        const manifest = readJson(`dist/${target}/manifest.json`);
        assert.equal(manifest.browser_specific_settings, undefined);
        assert.equal(manifest.minimum_chrome_version, '105');
        assert.equal(manifest.manifest_version, 3);
        assert.equal(manifest.version, '2026.12.31');
        assert.equal(manifest.background.service_worker, 'background.js');
        assert.equal(manifest.background.scripts, undefined);
    }
});

test('firefox build uses the PandaTube add-on id', () => {
    buildAll();
    const manifest = readJson('dist/firefox/manifest.json');
    assert.equal(manifest.browser_specific_settings.gecko.id, 'pandatube@xbandaku');
    assert.equal(manifest.browser_specific_settings.gecko.strict_min_version, '140.0');
    assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions.required, ['none']);
    assert.equal(manifest.browser_specific_settings.gecko_android.strict_min_version, '142.0');
    assert.equal(manifest.minimum_chrome_version, undefined);
    assert.equal(manifest.version, '2026.12.31');
    assert.equal(manifest.background.service_worker, undefined);
    assert.deepEqual(manifest.background.scripts, ['background.js']);
});

test('store and donation links are placeholders, and the original credit stays', () => {
    const readme = readText('README.md');
    const contributing = readText('CONTRIBUTING.md');
    const options = readText('src/options/options.html');
    const license = readText('LICENSE.txt');

    assert.equal(readme.includes('Based on [yt-tweaks](https://github.com/pedrosouu/yt-tweaks) by pedrosouu, MIT'), true);
    assert.equal(readme.includes('for Firefox 140 or later'), true);
    assert.equal(readme.includes('for Firefox 128 or later'), false);
    assert.equal(license.startsWith('MIT License\n\nCopyright (c) 2023 Pedro'), true);

    for (const text of [readme, contributing, options]) {
        assert.equal(text.includes('ko-fi.com/pedrosou'), false);
        assert.equal(text.includes('chromewebstore.google.com/detail/yt-tweaks'), false);
        assert.equal(text.includes('addons.mozilla.org/firefox/addon/youtube-tweaks'), false);
        assert.equal(text.includes('microsoftedge.microsoft.com/addons/detail/yt-tweaks'), false);
    }

    assert.equal(options.includes('<!-- TODO: PandaTube donation URL -->'), true);
});

test('store screenshots are 1280x800 PNGs', () => {
    const dir = path.join(ROOT, 'store', 'screenshots');
    const files = fs.readdirSync(dir).filter((name) => name.endsWith('.png')).sort();
    assert.equal(files.length >= 5, true);
    for (const file of files) {
        const buffer = fs.readFileSync(path.join(dir, file));
        assert.equal(buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), true);
        assert.equal(buffer.readUInt32BE(16), 1280);
        assert.equal(buffer.readUInt32BE(20), 800);
    }
});

test('store listings cover the three stores, permissions, and fees live in the store README', () => {
    const storeReadme = readText('store/README.md');
    assert.equal(storeReadme.includes('$5'), true);
    assert.equal(storeReadme.includes('Firefox Add-ons (AMO): free.'), true);
    assert.equal(storeReadme.includes('Microsoft Edge Add-ons: free.'), true);

    for (const file of ['store/chrome.md', 'store/firefox.md', 'store/edge.md']) {
        const text = readText(file);
        assert.equal(text.includes('PandaTube'), true);
        assert.equal(text.includes('Single-purpose statement') || text.includes('single-purpose'), true);
        assert.equal(text.includes('storage'), true);
        assert.equal(text.includes('sponsor.ajay.app'), true);
        assert.equal(text.includes('returnyoutubedislikeapi.com'), true);
    }
});

function sha256(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function zipHashes() {
    return ['chrome', 'edge', 'firefox'].map((target) => {
        const zip = path.join(ROOT, 'dist', 'pandatube-' + target + '.zip');
        return [target, sha256(zip)];
    });
}

test('repeated builds produce identical zip sha256 values', () => {
    buildAll();
    const first = zipHashes();
    buildAll();
    const second = zipHashes();
    assert.deepEqual(second, first);
    for (const [, hash] of first) {
        assert.match(hash, /^[0-9a-f]{64}$/);
    }
});

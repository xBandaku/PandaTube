'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mergeManifest } = require('../scripts/manifest-merge');
const { readJson } = require('./helpers/distribution');

test('chrome and edge overrides drop gecko settings and keep MV3 fields', () => {
    const base = readJson('src/manifest.json');
    for (const target of ['chrome', 'edge']) {
        const merged = mergeManifest(base, readJson(`manifests/${target}.json`));
        assert.equal(merged.manifest_version, 3);
        assert.equal(merged.name, 'PandaTube');
        assert.equal(merged.minimum_chrome_version, '105');
        assert.equal(merged.browser_specific_settings, undefined);
        assert.deepEqual(merged.permissions, ['storage', 'contextMenus']);
        assert.equal(merged.background.service_worker, 'background.js');
        assert.equal(merged.background.scripts, undefined);
        assert.equal(merged.action.default_popup, 'popup/popup.html');
    }
});

test('firefox override sets the PandaTube gecko id and strict min version', () => {
    const merged = mergeManifest(readJson('src/manifest.json'), readJson('manifests/firefox.json'));
    assert.equal(merged.manifest_version, 3);
    assert.equal(merged.minimum_chrome_version, undefined);
    assert.equal(merged.browser_specific_settings.gecko.id, 'pandatube@xbandaku');
    assert.equal(merged.browser_specific_settings.gecko.strict_min_version, '140.0');
    assert.deepEqual(merged.browser_specific_settings.gecko.data_collection_permissions.required, ['none']);
    assert.equal(merged.browser_specific_settings.gecko_android.strict_min_version, '142.0');
    assert.deepEqual(merged.permissions, ['storage', 'contextMenus']);
    assert.equal(merged.background.service_worker, undefined);
    assert.deepEqual(merged.background.scripts, ['background.js']);
    assert.notEqual(merged.browser_specific_settings.gecko.id, '{d867162c-4c38-4c5f-aca4-db6a6592d7da}');
});

test('merge keeps unrelated base keys and replaces nested gecko fields', () => {
    const merged = mergeManifest(
        {
            name: 'PandaTube',
            permissions: ['storage'],
            browser_specific_settings: {
                gecko: {
                    id: 'old@id',
                    strict_min_version: '109.0'
                }
            }
        },
        {
            browser_specific_settings: {
                gecko: {
                    id: 'pandatube@xbandaku'
                }
            }
        }
    );
    assert.deepEqual(merged.permissions, ['storage']);
    assert.equal(merged.browser_specific_settings.gecko.id, 'pandatube@xbandaku');
    assert.equal(merged.browser_specific_settings.gecko.strict_min_version, '109.0');
});

test('null override values delete keys', () => {
    const merged = mergeManifest({ keep: true, drop: 1 }, { drop: null });
    assert.equal(merged.keep, true);
    assert.equal('drop' in merged, false);
});

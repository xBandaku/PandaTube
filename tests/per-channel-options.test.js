const test = require('node:test');
const assert = require('node:assert/strict');
const { parseBackup, serializeBackup } = require('../src/options/polish/settings-backup.js');
const { loadExtensionCatalog } = require('./helpers/polish.js');
const { read } = require('./helpers/per-channel');

const NEW_KEYS = [
    'per_channel_playback',
    'per_channel_playback_option_sub_label',
    'set_channel_playback',
    'saved_per_channel_overrides',
    'clear_channel_override',
    'save_channel_override',
    'use_global_setting',
    'no_channel_overrides',
    'per_channel_quality',
    'per_channel_quality_cap',
    'volume_leveling_target',
    'per_channel_leveling_on'
];

test('options page exposes the per-channel feature and override list, off by default', () => {
    const html = read('src/options/tabs/player.html');
    assert.match(html, /id="perChannelPlayback"/);
    assert.match(html, /id="perChannelOverrides"/);
    assert.match(html, /id="volumeLevelingTarget"/);
    assert.doesNotMatch(html, /id="perChannelPlayback"[^>]*checked/);
    assert.match(html, /id="rememberChannelSpeed"/);
    assert.match(html, /id="channelSpeedButton"/);
});

test('player.html keeps the new controls next to the existing channel-speed options', () => {
    const html = read('src/options/tabs/player.html');
    const speed = html.indexOf('id="rememberChannelSpeed"');
    const feature = html.indexOf('id="perChannelPlayback"');
    const quality = html.indexOf('id="videoQuality"');
    assert.ok(speed > 0 && feature > speed && quality > feature);
    assert.equal(html.includes('id="autoFullscreen"'), true);
});

test('locale strings exist for en, de, and pt_BR next to playback keys', () => {
    for (const locale of ['en', 'de', 'pt_BR']) {
        const source = read(`src/_locales/${locale}/messages.json`);
        const messages = JSON.parse(source);
        for (const key of NEW_KEYS) {
            assert.equal(typeof messages[key]?.message, 'string', `${locale} missing ${key}`);
            assert.equal(messages[key].message.length > 0, true);
        }

        const speedIndex = source.indexOf('"set_channel_speed"');
        const playbackIndex = source.indexOf('"set_channel_playback"');
        const rememberIndex = source.indexOf('"remember_channel_speed"');
        const featureIndex = source.indexOf('"per_channel_playback"');
        const levelingIndex = source.indexOf('"volume_leveling"');
        const targetIndex = source.indexOf('"volume_leveling_target"');
        const cleanupIndex = source.indexOf('"cleanup"');

        assert.ok(playbackIndex > speedIndex);
        assert.ok(featureIndex > rememberIndex);
        assert.ok(targetIndex > levelingIndex);
        assert.ok(cleanupIndex > targetIndex);
        assert.ok(source.lastIndexOf('"per_channel_playback"') < cleanupIndex);
    }
});

test('settings export catalog includes the new per-channel keys', async () => {
    const catalog = await loadExtensionCatalog();
    assert.equal(catalog.perChannelPlayback, 'boolean');
    assert.equal(catalog.volumeLevelingTarget, 'number');
    assert.equal(catalog.perChannelOverrides, 'filters');
    assert.equal(catalog.perChannelSpeeds, 'list');
});

test('settings import keeps nested per-channel overrides and existing speeds', async () => {
    const catalog = await loadExtensionCatalog();
    const original = {
        perChannelPlayback: true,
        volumeLevelingTarget: -16,
        perChannelSpeeds: { 'Panda Channel': 1.5 },
        perChannelOverrides: {
            'Panda Channel': {
                quality: 'hd1080',
                qualityCap: 'hd720',
                volumeLeveling: false,
                volumeLevelingTarget: -18
            }
        }
    };

    const parsed = parseBackup(serializeBackup(original), catalog);
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.settings, original);
});

test('options page loads the per-channel overrides control before settings restore', () => {
    const html = read('src/options/options.html');
    const component = html.indexOf('components/per-channel-overrides.js');
    const options = html.indexOf('options.js');
    assert.ok(component > 0 && options > component);
    assert.doesNotMatch(read('src/options/components/per-channel-overrides.js'), /from '\/options\/options\.js'/);
});

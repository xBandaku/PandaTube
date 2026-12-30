const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function read(rel) {
    return fs.readFileSync(path.join(root, rel), 'utf8');
}

test('locale files include the new playback pack strings', () => {
    const keys = [
        'remember_channel_speed',
        'remember_channel_speed_option_sub_label',
        'auto_max_quality',
        'auto_max_quality_option_sub_label',
        'auto_max_quality_cap',
        'no_quality_cap',
        'volume_leveling',
        'volume_leveling_option_sub_label',
        'auto_theater_mode_option_sub_label'
    ];

    for (const locale of ['en', 'de', 'pt_BR']) {
        const messages = JSON.parse(read(`src/_locales/${locale}/messages.json`));
        for (const key of keys) {
            assert.ok(messages[key]?.message, `${locale} is missing ${key}`);
        }
    }
});

test('options page exposes toggles for every playback pack feature', () => {
    const html = read('src/options/tabs/player.html');
    for (const id of ['rememberChannelSpeed', 'rememberChannelSpeedDefault', 'autoMaxQuality', 'autoMaxQualityCap', 'volumeLeveling', 'autoTheaterMode']) {
        assert.match(html, new RegExp(`id="${id}"`));
    }
    assert.doesNotMatch(html, /id="rememberChannelSpeed"[^>]*checked/);
    assert.doesNotMatch(html, /id="autoMaxQuality"[^>]*checked/);
    assert.doesNotMatch(html, /id="volumeLeveling"[^>]*checked/);
    assert.doesNotMatch(html, /id="autoTheaterMode"[^>]*checked/);
});

test('manifest loads each playback feature as its own content script', () => {
    const manifest = JSON.parse(read('src/manifest.json'));
    const scripts = manifest.content_scripts[0].js;
    for (const file of [
        'tweaks/channel-playback-speed.js',
        'tweaks/auto-max-quality.js',
        'tweaks/volume-leveling.js',
        'tweaks/auto-theater-mode.js'
    ]) {
        assert.ok(scripts.includes(file), `missing ${file}`);
    }
});

test('existing player tweaks keep their storage keys and yield to the playback pack where needed', () => {
    const player = read('src/tweaks/player.js');
    assert.match(player, /if \(settings\.videoQuality\) \{/);
    assert.doesNotMatch(player, /settings\.videoQuality && !settings\.autoMaxQuality/);
    assert.match(player, /settings\.autoFullscreen/);
    assert.match(player, /perChannelSpeeds/);
    assert.match(player, /settings\.autoTheaterMode/);
});

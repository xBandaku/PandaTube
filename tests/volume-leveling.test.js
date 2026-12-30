const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTweaks } = require('./helpers/playback');

function createAudioContext() {
    const destination = { id: 'destination' };
    return class FakeAudioContext {
        constructor() {
            this.destination = destination;
            this.state = 'running';
        }
        createMediaElementSource() {
            return {
                connections: [],
                connect(node) { this.connections.push(node); },
                disconnect() { this.connections = []; }
            };
        }
        createGain() {
            return {
                gain: { value: 1 },
                connect(node) { this.output = node; }
            };
        }
        resume() { this.state = 'running'; }
    };
}

test('volume leveling is off by default', () => {
    const s = loadTweaks(['volume-leveling.js'], { AudioContext: createAudioContext() });
    s.init({});
    assert.equal(s.ytTweaks.volumeLeveling, undefined);
    assert.equal(s.video.levelingGainNode, undefined);
});

test('computes a lower gain for louder videos and a higher gain for quieter ones', () => {
    const helpers = loadTweaks(['volume-leveling.js']).ytTweaks.volumeLevelingHelpers;
    assert.ok(helpers.computeGain(-8) < 1);
    assert.ok(helpers.computeGain(-20) > 1);
    assert.equal(helpers.computeGain(undefined), 1);
});

test('applies leveling gain from YouTube loudness metadata', () => {
    const s = loadTweaks(['volume-leveling.js'], {
        AudioContext: createAudioContext(),
        loudnessDb: -8
    });
    s.init({ volumeLeveling: true });
    const expected = s.ytTweaks.volumeLevelingHelpers.computeGain(-8);
    assert.equal(s.ytTweaks.volumeLeveling.lastGain, expected);
    assert.equal(s.video.levelingGainNode.gain.value, expected);
});

test('prefers perceptual loudness over the legacy loudnessDb field', () => {
    const helpers = loadTweaks(['volume-leveling.js']).ytTweaks.volumeLevelingHelpers;
    const loudness = helpers.readLoudness({
        getPlayerResponse: () => ({
            playerConfig: {
                audioConfig: {
                    loudnessDb: 0.99,
                    perceptualLoudnessDb: -13.01,
                    trackAbsoluteLoudnessLkfs: -13.01
                }
            }
        })
    });
    assert.equal(loudness, -13.01);
    assert.ok(helpers.computeGain(loudness) > 0.8);
});

test('turning volume leveling off restores unity gain', () => {
    const s = loadTweaks(['volume-leveling.js'], {
        AudioContext: createAudioContext(),
        loudnessDb: -8
    });
    s.init({ volumeLeveling: true });
    s.ytTweaks.volumeLeveling.storageChanged();
    s.init({ volumeLeveling: false });
    assert.equal(s.video.levelingGainNode.gain.value, 1);
});

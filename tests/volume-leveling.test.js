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
        createMediaElementSource(video) {
            video.mediaSourceCreateCount = (video.mediaSourceCreateCount || 0) + 1;
            if (video.mediaSourceCreateCount > 1) throw new Error('duplicate media source');
            return {
                connections: [],
                connect(node) { this.connections.push(node); },
                disconnect() { this.connections = []; }
            };
        }
        createGain() {
            return {
                gain: { value: 1 },
                connections: [],
                connect(node) { this.connections.push(node); this.output = node; },
                disconnect() { this.connections = []; this.output = undefined; }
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
    assert.equal(helpers.computeGain(null), 1);
});

test('uses unity gain when loudness metadata is missing', () => {
    const s = loadTweaks(['volume-leveling.js'], {
        AudioContext: createAudioContext(),
        playerResponse: { playerConfig: { audioConfig: {} } }
    });
    s.init({ volumeLeveling: true });
    assert.equal(s.ytTweaks.volumeLeveling.lastGain, 1);
    assert.equal(s.video.levelingGainNode.gain.value, 1);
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

function graphSignature(video) {
    const source = video.mediaSource;
    const leveling = video.levelingGainNode;
    const booster = video.boosterGainNode;
    return {
        sourceOutputs: source.connections.slice(),
        levelingOutputs: leveling ? leveling.connections.slice() : [],
        boosterOutputs: booster ? booster.connections.slice() : []
    };
}

function enableBoostLikePlayer(video, AudioContextClass) {
    if (!video.audioCtx) {
        video.audioCtx = new AudioContextClass();
        video.mediaSource = video.audioCtx.createMediaElementSource(video);
    }
    if (!video.boosterGainNode) {
        video.boosterGainNode = video.audioCtx.createGain();
        video.boosterGainNode.gain.value = 2;
    }
}

test('builds source to leveling to boost regardless of start order', () => {
    const AudioContextClass = createAudioContext();

    const levelingFirst = loadTweaks(['volume-leveling.js'], {
        AudioContext: AudioContextClass,
        loudnessDb: -8
    });
    levelingFirst.init({ volumeLeveling: true });
    const sourceCountAfterLeveling = levelingFirst.video.mediaSourceCreateCount;
    enableBoostLikePlayer(levelingFirst.video, AudioContextClass);
    levelingFirst.ytTweaks.connectPlaybackAudioGraph(levelingFirst.video);
    const first = graphSignature(levelingFirst.video);
    assert.equal(sourceCountAfterLeveling, 1);
    assert.equal(levelingFirst.video.mediaSourceCreateCount, 1);
    assert.deepEqual(first.sourceOutputs, [levelingFirst.video.levelingGainNode]);
    assert.deepEqual(first.levelingOutputs, [levelingFirst.video.boosterGainNode]);
    assert.deepEqual(first.boosterOutputs, [levelingFirst.video.audioCtx.destination]);

    const boostFirst = loadTweaks(['volume-leveling.js'], {
        AudioContext: AudioContextClass,
        loudnessDb: -8
    });
    enableBoostLikePlayer(boostFirst.video, AudioContextClass);
    boostFirst.ytTweaks.connectPlaybackAudioGraph(boostFirst.video);
    boostFirst.init({ volumeLeveling: true });
    const second = graphSignature(boostFirst.video);
    assert.equal(boostFirst.video.mediaSourceCreateCount, 1);
    assert.deepEqual(second.sourceOutputs, [boostFirst.video.levelingGainNode]);
    assert.deepEqual(second.levelingOutputs, [boostFirst.video.boosterGainNode]);
    assert.deepEqual(second.boosterOutputs, [boostFirst.video.audioCtx.destination]);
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

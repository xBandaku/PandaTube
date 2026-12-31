'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { buildAll } = require('../scripts/build');
const { ROOT } = require('./helpers/distribution');

function sha256(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function zipHashes() {
    return ['chrome', 'edge', 'firefox'].map((target) => {
        const zip = path.join(ROOT, 'dist', `pandatube-${target}.zip`);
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

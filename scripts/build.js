#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { mergeManifest } = require('./manifest-merge');
const { zipDirectory } = require('./zip');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const TARGETS = ['chrome', 'edge', 'firefox'];

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function copyDir(from, to) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
        const source = path.join(from, entry.name);
        const dest = path.join(to, entry.name);
        if (entry.isDirectory()) {
            copyDir(source, dest);
        } else if (entry.isFile()) {
            fs.copyFileSync(source, dest);
        }
    }
}

function buildTarget(target) {
    const overridePath = path.join(ROOT, 'manifests', `${target}.json`);
    const outDir = path.join(DIST, target);
    const zipPath = path.join(DIST, `pandatube-${target}.zip`);
    const base = readJson(path.join(SRC, 'manifest.json'));
    const override = readJson(overridePath);
    const manifest = mergeManifest(base, override);

    fs.rmSync(outDir, { recursive: true, force: true });
    copyDir(SRC, outDir);
    fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    fs.rmSync(zipPath, { force: true });
    zipDirectory(outDir, zipPath);
    return { target, outDir, zipPath, manifest };
}

function buildAll() {
    fs.rmSync(DIST, { recursive: true, force: true });
    fs.mkdirSync(DIST, { recursive: true });
    return TARGETS.map(buildTarget);
}

if (require.main === module) {
    const results = buildAll();
    for (const result of results) {
        console.log(`Built ${result.target}: ${path.relative(ROOT, result.outDir)} and ${path.relative(ROOT, result.zipPath)}`);
    }
}

module.exports = {
    TARGETS,
    buildAll,
    buildTarget
};

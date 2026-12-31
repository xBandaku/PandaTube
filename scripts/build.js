#!/usr/bin/env node
'use strict';

const { execFileSync } = require('node:child_process');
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

function compareNames(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
}

function resolveBuildDate() {
    const epoch = process.env.SOURCE_DATE_EPOCH;
    if (epoch !== undefined && epoch !== '') {
        const seconds = Number(epoch);
        if (!Number.isInteger(seconds) || seconds < 0) {
            throw new Error('SOURCE_DATE_EPOCH must be a non-negative integer Unix timestamp');
        }
        return new Date(seconds * 1000);
    }

    const stamp = execFileSync('git', ['-C', ROOT, 'log', '-1', '--format=%ct'], { encoding: 'utf8' }).trim();
    const seconds = Number(stamp);
    if (!Number.isInteger(seconds) || seconds < 0) {
        throw new Error('Unable to read the last commit time');
    }
    return new Date(seconds * 1000);
}

function copyDir(from, to) {
    fs.mkdirSync(to, { recursive: true });
    const entries = fs.readdirSync(from, { withFileTypes: true }).sort((a, b) => compareNames(a.name, b.name));
    for (const entry of entries) {
        const source = path.join(from, entry.name);
        const dest = path.join(to, entry.name);
        if (entry.isDirectory()) {
            copyDir(source, dest);
        } else if (entry.isFile()) {
            fs.copyFileSync(source, dest);
        }
    }
}

function normalizeTree(dir, date) {
    fs.chmodSync(dir, 0o755);
    fs.utimesSync(dir, date, date);
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareNames(a.name, b.name));
    for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            normalizeTree(full, date);
        } else if (entry.isFile()) {
            fs.chmodSync(full, 0o644);
            fs.utimesSync(full, date, date);
        }
    }
}

function buildTarget(target, buildDate = resolveBuildDate()) {
    const overridePath = path.join(ROOT, 'manifests', `${target}.json`);
    const outDir = path.join(DIST, target);
    const zipPath = path.join(DIST, `pandatube-${target}.zip`);
    const base = readJson(path.join(SRC, 'manifest.json'));
    const override = readJson(overridePath);
    const manifest = mergeManifest(base, override);

    fs.rmSync(outDir, { recursive: true, force: true });
    copyDir(SRC, outDir);
    fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    normalizeTree(outDir, buildDate);
    fs.rmSync(zipPath, { force: true });
    zipDirectory(outDir, zipPath, { mtime: buildDate });
    return { target, outDir, zipPath, manifest };
}

function buildAll() {
    const buildDate = resolveBuildDate();
    fs.rmSync(DIST, { recursive: true, force: true });
    fs.mkdirSync(DIST, { recursive: true });
    return TARGETS.map((target) => buildTarget(target, buildDate));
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
    buildTarget,
    resolveBuildDate
};

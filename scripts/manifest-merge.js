'use strict';

function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function applyOverride(target, override) {
    for (const [key, value] of Object.entries(override)) {
        if (value === null) {
            delete target[key];
            continue;
        }
        if (isPlainObject(value) && isPlainObject(target[key])) {
            applyOverride(target[key], value);
            continue;
        }
        target[key] = clone(value);
    }
    return target;
}

function mergeManifest(base, override) {
    if (!isPlainObject(base)) {
        throw new Error('Base manifest must be an object');
    }
    if (!isPlainObject(override)) {
        throw new Error('Manifest override must be an object');
    }
    return applyOverride(clone(base), override);
}

module.exports = {
    mergeManifest
};

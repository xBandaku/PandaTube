const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { readOptionsSrc } = require('./helpers/hardening');

describe('safe DOM construction for previously flagged HTML insertion', function () {
    it('removes the dynamic innerHTML and insertAdjacentHTML calls web-ext flagged', function () {
        const options = readOptionsSrc('options/options.js');
        const list = readOptionsSrc('options/components/list-button.js');
        const picker = readOptionsSrc('options/components/color-picker-button.js');
        const overrides = readOptionsSrc('options/components/per-channel-overrides.js');
        const player = readOptionsSrc('tweaks/player.js');

        assert.equal(options.includes('insertAdjacentHTML'), false);
        assert.equal(list.includes('insertAdjacentHTML'), false);
        assert.equal(picker.includes('insertAdjacentHTML'), false);
        assert.equal(overrides.includes('insertAdjacentHTML'), false);
        assert.equal(player.includes('osd.insertAdjacentHTML'), false);
        assert.equal(player.includes("button.insertAdjacentHTML('afterbegin', icon)"), false);
        assert.equal(player.includes('button.innerHTML'), false);
        assert.equal(player.includes('popup.insertAdjacentHTML'), false);
        assert.equal(/\binnerHTML\b/.test(options), false);
        assert.equal(/\binnerHTML\b/.test(player), false);
    });

    it('loads options tab markup through DOMParser sanitization', function () {
        const src = readOptionsSrc('options/options.js');
        assert.equal(src.includes('DOMParser'), true);
        assert.equal(src.includes('sanitizeParsedTree'), true);
        assert.equal(src.includes('prependSanitizedMarkup'), true);
    });

    it('creates the list search field as a customized search-box input', function () {
        const list = readOptionsSrc('options/components/list-button.js');
        const search = readOptionsSrc('options/components/search-box.js');
        assert.equal(list.includes("createElement('input', { is: 'search-box' })"), true);
        assert.equal(search.includes('connectedCallback'), true);
        assert.equal(search.includes('insertAdjacentHTML'), false);
    });
});

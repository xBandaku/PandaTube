const test = require('node:test');
const assert = require('node:assert/strict');
const {
    keywordMatch,
    applyKeywordBlocker,
    createDom,
    waitForScan,
    feedHtml,
    localeMessages,
    readSrc
} = require('./helpers/blocker');

test('plain string keywords migrate to substring entries', () => {
    assert.deepEqual(keywordMatch.migrateKeywordList(['Prank', '  news  ', '']), [
        { text: 'Prank', mode: 'substring' },
        { text: 'news', mode: 'substring' }
    ]);
    assert.equal(keywordMatch.keywordListNeedsMigration(['prank']), true);
    assert.equal(keywordMatch.keywordListNeedsMigration([{ text: 'prank', mode: 'substring' }]), false);
});

test('substring matching stays case-insensitive and is the default', async () => {
    const env = createDom(feedHtml());
    applyKeywordBlocker({
        keywordBlocker: true,
        blockedKeywords: ['Prank']
    }, env);
    await waitForScan();

    assert.equal(env.document.getElementById('hide-search').classList.contains('yttw-keyword-blocked'), true);
    assert.equal(env.document.getElementById('keep').classList.contains('yttw-keyword-blocked'), false);
});

test('whole word matching is Unicode-aware and ignores substrings inside words', async () => {
    const env = createDom(feedHtml());
    applyKeywordBlocker({
        keywordBlocker: true,
        blockedKeywords: [{ text: 'cat', mode: 'word' }]
    }, env);
    await waitForScan();

    assert.equal(env.document.getElementById('cat-title').classList.contains('yttw-keyword-blocked'), true);
    assert.equal(env.document.getElementById('scatter').classList.contains('yttw-keyword-blocked'), false);

    assert.equal(keywordMatch.titleMatchesKeywords('Café catálogo', [{ text: 'cat', mode: 'word' }]), false);
    assert.equal(keywordMatch.titleMatchesKeywords('Ein süßes Käsekuchen Rezept', [{ text: 'Käsekuchen', mode: 'word' }]), true);
    assert.equal(keywordMatch.titleMatchesKeywords('cafe\u0301house', [{ text: 'cafe', mode: 'word' }]), false);
    assert.equal(keywordMatch.titleMatchesKeywords('cafe\u0301 latte', [{ text: 'café', mode: 'word' }]), true);
});

test('regex matching hides titles and skips invalid or nested patterns', async () => {
    const env = createDom(feedHtml());
    const ytTweaks = applyKeywordBlocker({
        keywordBlocker: true,
        blockedKeywords: [
            { text: 'news|prank', mode: 'regex' },
            { text: '(', mode: 'regex' },
            { text: '(a+)+$', mode: 'regex' }
        ]
    }, env);
    await waitForScan();

    assert.equal(env.document.getElementById('hide-search').classList.contains('yttw-keyword-blocked'), true);
    assert.equal(env.document.getElementById('hide-rec').classList.contains('yttw-keyword-blocked'), true);
    assert.equal(env.document.getElementById('keep').classList.contains('yttw-keyword-blocked'), false);
    assert.equal(ytTweaks.keywordBlocker.entries.length, 3);
});

test('regex validation rejects long, invalid, nested, and excess patterns', () => {
    assert.equal(keywordMatch.compileSafeRegex('(').error, 'invalid_regex');
    assert.equal(keywordMatch.compileSafeRegex('(a+)+').error, 'nested_quantifiers');
    assert.equal(keywordMatch.compileSafeRegex('(a|aa)+$').error, 'nested_quantifiers');
    assert.equal(keywordMatch.compileSafeRegex('a'.repeat(keywordMatch.MAX_PATTERN_LENGTH + 1)).error, 'too_long');
    assert.equal(keywordMatch.compileSafeRegex('news|prank').ok, true);

    const tooMany = Array.from({ length: keywordMatch.MAX_REGEX_PATTERNS + 1 }, (_, i) => ({
        text: 'pattern' + i,
        mode: 'regex'
    }));
    const validated = keywordMatch.validateKeywordList(tooMany);
    assert.equal(validated.ok, false);
    assert.equal(validated.errors.some(error => error.error === 'too_many_regex'), true);
});

test('a bad regex never throws while matching a title', () => {
    assert.equal(keywordMatch.titleMatchesKeywords('Weekly news recap', [
        { text: '(', mode: 'regex' },
        { text: '(a+)+$', mode: 'regex' },
        { text: '(a|aa)+$', mode: 'regex' }
    ]), false);
});

test('invalid regexes do not consume the runtime regex cap', () => {
    const list = [
        ...Array.from({ length: keywordMatch.MAX_REGEX_PATTERNS }, (_, i) => ({
            text: '(' + i,
            mode: 'regex'
        })),
        { text: 'news', mode: 'regex' }
    ];
    assert.equal(keywordMatch.titleMatchesKeywords('Weekly news recap', list), true);
});

test('regex deduplication keeps case-sensitive patterns distinct', () => {
    const migrated = keywordMatch.migrateKeywordList([
        { text: '\\p{L}', mode: 'regex' },
        { text: '\\P{L}', mode: 'regex' }
    ]);
    assert.equal(migrated.length, 2);
    assert.equal(keywordMatch.titleMatchesKeywords('123', migrated), true);
});

test('keyword match locale strings exist near the cleanup keys', () => {
    const keys = [
        'blocked_keywords_option_sub_label',
        'keyword_match_substring',
        'keyword_match_word',
        'keyword_match_regex',
        'keyword_error_invalid_regex',
        'keyword_error_nested_quantifiers'
    ];

    for (const locale of ['en', 'de', 'pt_BR']) {
        const messages = localeMessages(locale);
        const ordered = Object.keys(messages);
        assert.equal(ordered.indexOf('keyword') < ordered.indexOf('keyword_match_mode'), true);
        for (const key of keys) {
            assert.equal(typeof messages[key]?.message, 'string', `${locale} missing ${key}`);
        }
    }

    const html = readSrc('options/tabs/cleanup.html');
    assert.equal(html.includes('listType="keyword"'), true);
    assert.equal(html.includes('id="blockedKeywords"'), true);
});

(function (root) {
    const MATCH_MODES = ['substring', 'word', 'regex'];
    const MAX_PATTERN_LENGTH = 100;
    const MAX_KEYWORD_LENGTH = 200;
    const MAX_REGEX_PATTERNS = 50;
    const MAX_KEYWORD_ENTRIES = 250;
    const MAX_MATCH_TEXT_LENGTH = 300;

    function migrateKeywordList(list) {
        if (!Array.isArray(list)) return [];
        const seen = new Set();
        const entries = [];

        for (const item of list) {
            const entry = normalizeKeywordEntry(item);
            if (!entry) continue;
            const key = entry.mode === 'regex'
                ? entry.mode + '\0' + entry.text
                : entry.mode + '\0' + entry.text.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            entries.push(entry);
            if (entries.length >= MAX_KEYWORD_ENTRIES) break;
        }

        return entries;
    }

    function keywordListNeedsMigration(list) {
        if (!Array.isArray(list)) return false;
        return list.some(item => typeof item === 'string' || (item && typeof item === 'object' && (!item.text || !MATCH_MODES.includes(item.mode))));
    }

    function normalizeKeywordEntry(item) {
        if (item == null) return null;

        if (typeof item === 'string') {
            const text = item.trim();
            if (!text) return null;
            return { text, mode: 'substring' };
        }

        if (typeof item !== 'object') return null;

        const text = String(item.text ?? item.keyword ?? item.pattern ?? '').trim();
        if (!text) return null;

        const mode = MATCH_MODES.includes(item.mode) ? item.mode : 'substring';
        return { text, mode };
    }

    function validateKeywordEntry(item, regexCount = 0) {
        const entry = normalizeKeywordEntry(item);
        if (!entry) return { ok: false, error: 'empty' };

        if (entry.mode !== 'regex' && entry.text.length > MAX_KEYWORD_LENGTH) {
            return { ok: false, error: 'too_long', entry };
        }

        if (entry.mode === 'regex') {
            if (regexCount >= MAX_REGEX_PATTERNS) return { ok: false, error: 'too_many_regex', entry };
            const compiled = compileSafeRegex(entry.text);
            if (!compiled.ok) return { ok: false, error: compiled.error, entry };
        }

        return { ok: true, entry };
    }

    function validateKeywordList(list) {
        const entries = [];
        const errors = [];
        let regexCount = 0;

        for (const item of Array.isArray(list) ? list : []) {
            const result = validateKeywordEntry(item, regexCount);
            if (!result.ok) {
                errors.push(result);
                if (result.entry) entries.push(result.entry);
                continue;
            }
            if (result.entry.mode === 'regex') regexCount++;
            entries.push(result.entry);
        }

        return { ok: errors.length === 0, entries: migrateKeywordList(entries), errors };
    }

    function compileSafeRegex(pattern) {
        const source = String(pattern || '');
        if (!source) return { ok: false, error: 'empty' };
        if (source.length > MAX_PATTERN_LENGTH) return { ok: false, error: 'too_long' };
        if (hasNestedQuantifiers(source) || hasQuantifiedAlternation(source)) {
            return { ok: false, error: 'nested_quantifiers' };
        }

        try {
            return { ok: true, regex: new RegExp(source, 'iu') };
        } catch {
            return { ok: false, error: 'invalid_regex' };
        }
    }

    function hasNestedQuantifiers(pattern) {
        const groupHasQuantifier = [false];
        let i = 0;

        while (i < pattern.length) {
            const char = pattern[i];

            if (char === '\\') {
                i += 2;
                continue;
            }

            if (char === '[') {
                i++;
                while (i < pattern.length && pattern[i] !== ']') {
                    if (pattern[i] === '\\') i++;
                    i++;
                }
                i++;
                continue;
            }

            if (char === '(') {
                groupHasQuantifier.push(false);
                i++;
                if (pattern[i] === '?') {
                    i++;
                    if (pattern[i] === ':' || pattern[i] === '=' || pattern[i] === '!') i++;
                    else if (pattern[i] === '<') {
                        i++;
                        if (pattern[i] === '=' || pattern[i] === '!') i++;
                        else while (i < pattern.length && pattern[i] !== '>') i++;
                        if (pattern[i] === '>') i++;
                    }
                }
                continue;
            }

            if (char === ')') {
                const innerQuantified = groupHasQuantifier.pop() || false;
                const next = pattern[i + 1];
                const groupQuantified = next === '+' || next === '*' || next === '?' || next === '{';
                if (innerQuantified && groupQuantified) return true;
                if (innerQuantified && groupHasQuantifier.length) {
                    groupHasQuantifier[groupHasQuantifier.length - 1] = true;
                }
                i++;
                continue;
            }

            if (isQuantifierAt(pattern, i)) {
                if (groupHasQuantifier.length) groupHasQuantifier[groupHasQuantifier.length - 1] = true;
            }

            i++;
        }

        return false;
    }

    function isQuantifierAt(pattern, index) {
        const char = pattern[index];
        if (char === '+' || char === '*' || char === '?') return true;
        if (char !== '{') return false;
        return /^\{\d+(,\d*)?\}/.test(pattern.slice(index));
    }

    function hasQuantifiedAlternation(pattern) {
        const groupHasAlternation = [false];
        let i = 0;

        while (i < pattern.length) {
            const char = pattern[i];

            if (char === '\\') {
                i += 2;
                continue;
            }

            if (char === '[') {
                i++;
                while (i < pattern.length && pattern[i] !== ']') {
                    if (pattern[i] === '\\') i++;
                    i++;
                }
                i++;
                continue;
            }

            if (char === '(') {
                groupHasAlternation.push(false);
                i++;
                if (pattern[i] === '?') {
                    i++;
                    if (pattern[i] === ':' || pattern[i] === '=' || pattern[i] === '!') i++;
                    else if (pattern[i] === '<') {
                        i++;
                        if (pattern[i] === '=' || pattern[i] === '!') i++;
                        else while (i < pattern.length && pattern[i] !== '>') i++;
                        if (pattern[i] === '>') i++;
                    }
                }
                continue;
            }

            if (char === '|') {
                if (groupHasAlternation.length) groupHasAlternation[groupHasAlternation.length - 1] = true;
                i++;
                continue;
            }

            if (char === ')') {
                const innerAlternation = groupHasAlternation.pop() || false;
                if (innerAlternation && isQuantifierAt(pattern, i + 1)) return true;
                if (innerAlternation && groupHasAlternation.length) {
                    groupHasAlternation[groupHasAlternation.length - 1] = true;
                }
                i++;
                continue;
            }

            i++;
        }

        return false;
    }

    function escapeRegExp(value) {
        return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function normalizeForWordMatch(value) {
        return String(value || '').normalize('NFC');
    }

    function compileKeywordMatcher(entry) {
        const normalized = normalizeKeywordEntry(entry);
        if (!normalized) return null;

        if (normalized.mode === 'substring') {
            const needle = normalized.text.toLowerCase();
            return {
                entry: normalized,
                test(title) {
                    return String(title || '').toLowerCase().includes(needle);
                }
            };
        }

        if (normalized.mode === 'word') {
            if (normalized.text.length > MAX_KEYWORD_LENGTH) return null;
            try {
                const keyword = normalizeForWordMatch(normalized.text);
                const regex = new RegExp(`(?<![\\p{L}\\p{N}\\p{M}_])${escapeRegExp(keyword)}(?![\\p{L}\\p{N}\\p{M}_])`, 'iu');
                return {
                    entry: normalized,
                    test(title) {
                        return safeRegexTest(regex, normalizeForWordMatch(title));
                    }
                };
            } catch {
                return null;
            }
        }

        const compiled = compileSafeRegex(normalized.text);
        if (!compiled.ok) return null;
        return {
            entry: normalized,
            test(title) {
                return safeRegexTest(compiled.regex, title);
            }
        };
    }

    function compileKeywordMatchers(list) {
        const matchers = [];
        let regexCount = 0;

        for (const entry of migrateKeywordList(list)) {
            const matcher = compileKeywordMatcher(entry);
            if (!matcher) continue;
            if (entry.mode === 'regex') {
                if (regexCount >= MAX_REGEX_PATTERNS) continue;
                regexCount++;
            }
            matchers.push(matcher);
        }

        return matchers;
    }

    function titleMatchesKeywords(title, listOrMatchers) {
        const text = String(title || '');
        if (!text) return false;

        const matchers = Array.isArray(listOrMatchers) && listOrMatchers[0]?.test
            ? listOrMatchers
            : compileKeywordMatchers(listOrMatchers);

        try {
            return matchers.some(matcher => matcher.test(text));
        } catch {
            return false;
        }
    }

    function safeRegexTest(regex, title) {
        try {
            const text = String(title || '').slice(0, MAX_MATCH_TEXT_LENGTH);
            regex.lastIndex = 0;
            return regex.test(text);
        } catch {
            return false;
        }
    }

    function keywordEntriesEqual(a, b) {
        return JSON.stringify(migrateKeywordList(a)) === JSON.stringify(migrateKeywordList(b));
    }

    const api = {
        MATCH_MODES,
        MAX_PATTERN_LENGTH,
        MAX_KEYWORD_LENGTH,
        MAX_REGEX_PATTERNS,
        MAX_KEYWORD_ENTRIES,
        MAX_MATCH_TEXT_LENGTH,
        migrateKeywordList,
        keywordListNeedsMigration,
        normalizeKeywordEntry,
        validateKeywordEntry,
        validateKeywordList,
        compileSafeRegex,
        hasNestedQuantifiers,
        hasQuantifiedAlternation,
        compileKeywordMatcher,
        compileKeywordMatchers,
        titleMatchesKeywords,
        keywordEntriesEqual
    };

    root.pandaTubeKeywordMatch = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRobots, groupFor, isAllowed, evaluate } from '../src/robots.js';

const txt = readFileSync(new URL('./site/robots.txt', import.meta.url), 'utf8');

test('groups consecutive user-agents and reads sitemaps', () => {
    const p = parseRobots(txt);
    assert.equal(p.groups.length, 3);
    assert.deepEqual(p.groups[0].agents, ['gptbot', 'ccbot']);
    assert.deepEqual(p.sitemaps, ['https://ex.com/sitemap.xml']);
});

test('longest match wins and allow wins ties', () => {
    const g = groupFor(parseRobots(txt), 'ClaudeBot');
    assert.equal(isAllowed(g.rules, '/private/x').allowed, false);
    assert.equal(isAllowed(g.rules, '/private/public-page').allowed, true);
    assert.equal(isAllowed(g.rules, '/').allowed, true);
    assert.equal(isAllowed([{ type: 'disallow', path: '/*.pdf$' }], '/a/b.pdf').allowed, false);
    assert.equal(isAllowed([{ type: 'disallow', path: '/*.pdf$' }], '/a/b.pdf?x').allowed, true);
});

test('evaluates bots, falling back to *', () => {
    const r = evaluate(txt, { paths: ['/', '/admin'] });
    const by = Object.fromEntries(r.map((b) => [b.bot, b]));
    assert.equal(by.GPTBot.access, 'blocked');
    assert.equal(by.CCBot.access, 'blocked');
    assert.equal(by.ClaudeBot.access, 'allowed');
    assert.equal(by.PerplexityBot.access, 'partial');
    assert.equal(by.PerplexityBot.namedInRobots, false);
});

test('empty robots allows all', () => {
    assert.ok(evaluate('').every((b) => b.access === 'allowed'));
});

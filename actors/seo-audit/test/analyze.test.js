import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { analyzePage, findDuplicates, resolve } from '../src/analyze.js';

const load = (f) => cheerio.load(readFileSync(new URL(`./site/${f}`, import.meta.url), 'utf8'));

test('flags common issues on a weak page', () => {
    const r = analyzePage(load('index.html'), { url: 'https://ex.com/', statusCode: 200, loadTimeMs: 100 });
    const codes = r.issues.map((i) => i.code);
    for (const c of ['title-too-short', 'missing-meta-description', 'images-missing-alt', 'thin-content', 'missing-canonical']) assert.ok(codes.includes(c), c);
    assert.equal(r.internalLinks, 3);
});

test('reads structured data and multiple h1s', () => {
    const r = analyzePage(load('about.html'), { url: 'https://ex.com/about.html', statusCode: 200 });
    assert.deepEqual(r.structuredDataTypes, ['Organization']);
    assert.ok(r.issues.some((i) => i.code === 'multiple-h1'));
    assert.ok(r.issues.some((i) => i.code === 'missing-viewport'));
});

test('finds duplicate titles', () => {
    const d = findDuplicates([{ url: 'a', title: 'X' }, { url: 'b', title: 'X' }, { url: 'c', title: 'Y' }], 'title');
    assert.deepEqual(d, [{ value: 'X', urls: ['a', 'b'] }]);
});

test('resolve ignores mailto and fragments', () => {
    assert.equal(resolve('mailto:a@b.c', 'https://x.com'), null);
    assert.equal(resolve('/p#h', 'https://x.com'), 'https://x.com/p');
});

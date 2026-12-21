import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { readPreview } from '../src/preview.js';

const load = (f) => cheerio.load(readFileSync(new URL(`./site/${f}`, import.meta.url), 'utf8'));

test('complete tags give no issues', () => {
    const r = readPreview(load('good.html'), 'https://ex.com/good');
    assert.equal(r.shown.image, 'https://ex.com/img.png');
    assert.equal(r.issueCount, 0);
});

test('bare page falls back to title and lists issues', () => {
    const r = readPreview(load('bare.html'), 'https://ex.com/bare');
    assert.ok(r.shown.title.startsWith('Bare page'));
    assert.ok(r.issues.some((i) => i.includes('og:image')));
    assert.ok(r.issues.some((i) => i.includes('twitter:card')));
    assert.ok(r.issues.some((i) => i.includes('cut off')));
});

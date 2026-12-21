import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { toMarkdown, chunk } from '../src/convert.js';

const html = readFileSync(new URL('./site/index.html', import.meta.url), 'utf8');

test('extracts main content as clean markdown', () => {
    const r = toMarkdown(cheerio.load(html), 'https://ex.com/guide');
    assert.equal(r.title, 'Guide to Widgets');
    assert.ok(r.markdown.startsWith('# Guide to Widgets'));
    assert.ok(r.markdown.includes('**useful**'));
    assert.ok(r.markdown.includes('| Widget | Price |'));
    assert.ok(r.markdown.includes('[more widgets](https://ex.com/more.html)'));
    assert.ok(r.markdown.includes('![A widget](https://ex.com/w.png)'));
    assert.ok(r.markdown.includes('```'));
    for (const junk of ['Home', 'cookies', 'Related posts', 'Copyright', 'var x']) assert.ok(!r.markdown.includes(junk), junk);
});

test('options drop images and links', () => {
    const r = toMarkdown(cheerio.load(html), 'https://ex.com/guide', { keepImages: false, keepLinks: false });
    assert.ok(!r.markdown.includes('!['));
    assert.ok(r.markdown.includes('See more widgets.'));
});

test('chunks on headings within size', () => {
    const md = '# A\n\n' + 'x '.repeat(300) + '\n\n## B\n\n' + 'y '.repeat(300);
    const cs = chunk(md, 700);
    assert.ok(cs.length >= 2);
    assert.ok(cs.every((c) => c.length <= 700));
});

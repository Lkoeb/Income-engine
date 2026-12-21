import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { detect, socialProfiles } from '../src/detect.js';

const html = readFileSync(new URL('./site/index.html', import.meta.url), 'utf8');
const $ = cheerio.load(html);

test('detects technologies with versions from html and headers', () => {
    const t = detect(html, $, { server: 'cloudflare', 'x-powered-by': 'PHP/8.2.1', 'set-cookie': ['PHPSESSID=abc; path=/'] });
    const names = t.map((x) => x.name);
    for (const n of ['WordPress', 'WooCommerce', 'jQuery', 'Google Analytics 4', 'Meta Pixel', 'Stripe', 'Google Fonts', 'Cloudflare', 'PHP']) assert.ok(names.includes(n), n);
    assert.equal(t.find((x) => x.name === 'WordPress').version, '6.4.2');
    assert.equal(t.find((x) => x.name === 'PHP').version, '8.2.1');
    assert.ok(!names.includes('Shopify'));
    assert.ok(!names.includes('Google Analytics (Universal)'));
});

test('extracts social profiles but skips share links', () => {
    const s = socialProfiles($);
    assert.equal(s.facebook, 'https://www.facebook.com/acmeshop');
    assert.equal(s.linkedin, 'https://www.linkedin.com/company/acme');
    assert.equal(s.x, 'https://x.com/acme');
});

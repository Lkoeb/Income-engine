import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { analyze, validate } from '../src/extract.js';

const $ = cheerio.load(readFileSync(new URL('./site/product.html', import.meta.url), 'utf8'));

test('finds JSON-LD graph items, microdata, and parse errors', () => {
    const r = analyze($, 'https://x.com/p');
    assert.deepEqual(r.types.sort(), ['BreadcrumbList', 'Plumber', 'Product']);
    assert.equal(r.parseErrors.length, 1);
    assert.deepEqual(r.formats, ['JSON-LD', 'Microdata']);
});

test('validates required and recommended properties, nested', () => {
    const r = analyze($, 'https://x.com/p');
    const offer = r.checks.find((c) => c.type === 'Offer');
    assert.equal(offer.errors.length, 0);
    assert.ok(offer.warnings.some((w) => w.includes('priceCurrency')));
    const crumbs = r.checks.find((c) => c.type === 'BreadcrumbList');
    assert.ok(crumbs.errors.some((e) => e.includes('item 2 has no "position"')));
    const plumber = r.checks.find((c) => c.type === 'Plumber');
    assert.equal(plumber.errors.length, 0);
    assert.ok(plumber.warnings.some((w) => w.includes('telephone')));
});

test('either-or requirements', () => {
    const [p] = validate({ '@type': 'Product', name: 'X' });
    assert.equal(p.errors.length, 1);
    assert.match(p.errors[0], /"offers" or "review" or "aggregateRating"/);
});

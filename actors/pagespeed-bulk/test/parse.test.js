import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseResult, rating } from '../src/parse.js';

const data = JSON.parse(readFileSync(new URL('./fixture.json', import.meta.url), 'utf8'));

test('parses scores, lab and field metrics', () => {
    const r = parseResult('https://example.com', 'mobile', data);
    assert.equal(r.performanceScore, 72);
    assert.equal(r.seoScore, 90);
    assert.equal(r.accessibilityScore, null);
    assert.equal(r.largestContentfulPaintMs, 3120);
    assert.equal(r.cumulativeLayoutShift, 0.042);
    assert.equal(r.fieldDataAvailable, true);
    assert.equal(r.coreWebVitalsAssessment, 'AVERAGE');
    assert.equal(r.field_cls, 0.05);
    assert.equal(r.field_inp_rating, 'FAST');
});

test('orders opportunities by savings and drops zero savings', () => {
    const r = parseResult('https://example.com', 'mobile', data);
    assert.deepEqual(r.topOpportunities.map((o) => o.id), ['unused-javascript', 'render-blocking-resources']);
});

test('handles no field data', () => {
    const r = parseResult('https://x.com', 'desktop', { lighthouseResult: { categories: {}, audits: {} }, loadingExperience: { initial_url: 'x' } });
    assert.equal(r.fieldDataAvailable, false);
    assert.equal(r.field_lcp, null);
});

test('rating bands', () => {
    assert.equal(rating(95), 'good');
    assert.equal(rating(60), 'needs improvement');
    assert.equal(rating(10), 'poor');
});

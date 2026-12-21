import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSitemap, sitemapsFromRobots, decodeBody } from '../src/sitemap.js';

const read = (f) => readFileSync(new URL(`./site/${f}`, import.meta.url));

test('parses a sitemap index', () => {
    const r = parseSitemap(read('sitemap_index.xml').toString());
    assert.equal(r.kind, 'index');
    assert.equal(r.sitemaps.length, 3);
});

test('parses a urlset with lastmod, priority and images', () => {
    const r = parseSitemap(read('posts.xml').toString());
    assert.equal(r.kind, 'urlset');
    assert.equal(r.urls.length, 2);
    assert.equal(r.urls[0].lastmod, '2026-12-01');
    assert.equal(r.urls[0].priority, 0.8);
    assert.deepEqual(r.urls[0].images, ['http://localhost:8769/a.png']);
});

test('decodes gzip and parses single-url sets', () => {
    const r = parseSitemap(decodeBody(read('pages.xml.gz'), 'x.xml.gz'));
    assert.equal(r.urls.length, 2);
    const one = parseSitemap('<urlset><url><loc>https://a.com/</loc></url></urlset>');
    assert.equal(one.urls.length, 1);
});

test('reads robots.txt and plain text sitemaps', () => {
    assert.deepEqual(sitemapsFromRobots(read('robots.txt').toString()), ['http://localhost:8769/sitemap_index.xml']);
    assert.equal(parseSitemap('https://a.com/1\nhttps://a.com/2\n').urls.length, 2);
});

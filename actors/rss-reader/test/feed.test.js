import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFeed, discoverFeeds, isFeed } from '../src/feed.js';

const read = (f) => readFileSync(new URL(`./site/${f}`, import.meta.url), 'utf8');

test('parses RSS 2.0 with content and enclosure', () => {
    const { feed, items } = parseFeed(read('rss.xml'), 'https://acme.test/rss.xml');
    assert.equal(feed.title, 'Acme Blog');
    assert.equal(items.length, 2);
    assert.equal(items[0].title, 'Hello & welcome');
    assert.equal(items[0].published, '2026-12-14T10:00:00.000Z');
    assert.equal(items[0].author, 'Ann');
    assert.equal(items[0].summary, 'Short intro');
    assert.equal(items[0].contentText, 'Full post body');
    assert.equal(items[0].image, 'https://acme.test/a.jpg');
});

test('parses Atom', () => {
    const { feed, items } = parseFeed(read('atom.xml'), 'x');
    assert.equal(feed.format, 'Atom');
    assert.equal(items[0].url, 'https://a.test/1');
    assert.equal(items[0].author, 'Bo');
    assert.deepEqual(items[0].categories, ['ai']);
    assert.equal(items[0].contentText, 'Body');
});

test('discovers feeds from html', () => {
    assert.ok(!isFeed(read('index.html')));
    assert.deepEqual(discoverFeeds(read('index.html'), 'https://acme.test/'), ['https://acme.test/rss.xml']);
});

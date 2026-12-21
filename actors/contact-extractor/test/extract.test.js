import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { extractContacts, contactPageLinks } from '../src/extract.js';

const read = (f) => readFileSync(new URL(`./site/${f}`, import.meta.url), 'utf8');

test('extracts emails, phones and socials, skipping junk', () => {
    const html = read('index.html');
    const r = extractContacts(cheerio.load(html), html);
    assert.deepEqual(r.emails.sort(), ['office@acme.test', 'sales@acme.test']);
    assert.deepEqual(r.phones, ['+15550102000']);
    assert.equal(r.socials.facebook, 'https://www.facebook.com/acmeplumbing');
    assert.equal(r.socials.instagram, 'https://www.instagram.com/acme.plumb/');
});

test('mailto and tel links are normalized', () => {
    const html = read('contact-us/index.html');
    const r = extractContacts(cheerio.load(html), html);
    assert.deepEqual(r.emails, ['hello@acme.test']);
    assert.deepEqual(r.phones, ['+15550103000']);
    assert.ok(r.socials.whatsapp);
});

test('finds contact and about pages only', () => {
    const links = contactPageLinks(cheerio.load(read('index.html')), 'https://acme.test/');
    assert.deepEqual(links, ['https://acme.test/contact-us', 'https://acme.test/about']);
});

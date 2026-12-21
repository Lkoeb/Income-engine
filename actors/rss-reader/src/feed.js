import { XMLParser } from 'fast-xml-parser';
import * as cheerio from 'cheerio';

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', removeNSPrefix: false, trimValues: true, isArray: (n) => ['item', 'entry', 'link', 'category', 'enclosure', 'media:content'].includes(n), processEntities: true, htmlEntities: true });

const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const text = (v) => {
    if (v === undefined || v === null) return '';
    if (typeof v === 'object') return String(v['#text'] ?? '');
    return String(v);
};
const strip = (html) => cheerio.load(`<div>${html}</div>`)('div').text().replace(/\s+/g, ' ').trim();
const iso = (d) => { const t = Date.parse(d); return Number.isNaN(t) ? null : new Date(t).toISOString(); };

export function isFeed(body) {
    return /<(rss|feed|rdf:RDF)[\s>]/i.test(body.slice(0, 2000));
}

export function discoverFeeds(html, baseUrl) {
    const $ = cheerio.load(html);
    const out = [];
    $('link[rel="alternate"]').each((_, el) => {
        const type = ($(el).attr('type') || '').toLowerCase();
        if (/rss|atom|rdf/.test(type) && $(el).attr('href')) {
            try { out.push(new URL($(el).attr('href'), baseUrl).href); } catch { /* ignore */ }
        }
    });
    return [...new Set(out)];
}

export function parseFeed(xml, feedUrl) {
    const doc = parser.parse(xml);
    if (doc.rss) {
        const ch = doc.rss.channel || {};
        const feed = { feedUrl, format: 'RSS', title: text(ch.title), siteUrl: text(arr(ch.link)[0]), description: text(ch.description) };
        const items = arr(ch.item).map((it) => {
            const html = text(it['content:encoded']) || text(it.description);
            return {
                title: text(it.title),
                url: text(arr(it.link)[0]) || text(it.guid),
                published: iso(text(it.pubDate) || text(it['dc:date'])),
                author: text(it['dc:creator']) || text(it.author),
                categories: arr(it.category).map(text).filter(Boolean),
                summary: strip(text(it.description)).slice(0, 500),
                contentHtml: html,
                contentText: strip(html),
                image: arr(it.enclosure).find((e) => /^image\//.test(e['@type'] || ''))?.['@url'] || arr(it['media:content'])[0]?.['@url'] || null,
                guid: text(it.guid) || null,
            };
        });
        return { feed, items };
    }
    if (doc.feed) {
        const f = doc.feed;
        const linkOf = (links, rel = 'alternate') => {
            const l = arr(links).find((x) => (x['@rel'] || 'alternate') === rel) || arr(links)[0];
            return l ? l['@href'] || text(l) : '';
        };
        const feed = { feedUrl, format: 'Atom', title: text(f.title), siteUrl: linkOf(f.link), description: text(f.subtitle) };
        const items = arr(f.entry).map((e) => {
            const html = text(e.content) || text(e.summary);
            return {
                title: text(e.title),
                url: linkOf(e.link),
                published: iso(text(e.published) || text(e.updated)),
                author: text(e.author?.name),
                categories: arr(e.category).map((c) => c['@term'] || text(c)).filter(Boolean),
                summary: strip(text(e.summary) || html).slice(0, 500),
                contentHtml: html,
                contentText: strip(html),
                image: null,
                guid: text(e.id) || null,
            };
        });
        return { feed, items };
    }
    if (doc['rdf:RDF']) {
        const r = doc['rdf:RDF'];
        const feed = { feedUrl, format: 'RDF', title: text(r.channel?.title), siteUrl: text(arr(r.channel?.link)[0]), description: text(r.channel?.description) };
        const items = arr(r.item).map((it) => ({
            title: text(it.title), url: text(arr(it.link)[0]), published: iso(text(it['dc:date'])), author: text(it['dc:creator']),
            categories: [], summary: strip(text(it.description)).slice(0, 500), contentHtml: text(it.description), contentText: strip(text(it.description)), image: null, guid: null,
        }));
        return { feed, items };
    }
    throw new Error('Not an RSS, Atom or RDF feed.');
}

import { XMLParser } from 'fast-xml-parser';
import { gunzipSync } from 'node:zlib';

const parser = new XMLParser({ ignoreAttributes: true, removeNSPrefix: true, trimValues: true, isArray: (name) => ['url', 'sitemap', 'image', 'video', 'link'].includes(name) });

const arr = (v) => (Array.isArray(v) ? v : v === undefined ? [] : [v]);

export function decodeBody(buf, url = '') {
    const b = Buffer.from(buf);
    if (b[0] === 0x1f && b[1] === 0x8b) return gunzipSync(b).toString('utf8');
    if (url.endsWith('.gz')) {
        try {
            return gunzipSync(b).toString('utf8');
        } catch {
            /* served already decompressed */
        }
    }
    return b.toString('utf8');
}

// Returns { kind: 'index', sitemaps: [...] } or { kind: 'urlset', urls: [...] } or { kind: 'text', urls } or { kind: 'unknown' }.
export function parseSitemap(text) {
    const trimmed = text.trim();
    if (!trimmed.startsWith('<')) {
        const urls = trimmed.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^https?:\/\//.test(l)).map((loc) => ({ loc }));
        return urls.length ? { kind: 'text', urls } : { kind: 'unknown' };
    }
    let doc;
    try {
        doc = parser.parse(trimmed);
    } catch {
        return { kind: 'unknown' };
    }
    if (doc.sitemapindex) {
        return { kind: 'index', sitemaps: arr(doc.sitemapindex.sitemap).map((s) => ({ loc: String(s.loc || '').trim(), lastmod: s.lastmod || null })).filter((s) => s.loc) };
    }
    if (doc.urlset) {
        const urls = arr(doc.urlset.url).map((u) => {
            const row = { loc: String(u.loc || '').trim() };
            if (u.lastmod) row.lastmod = String(u.lastmod);
            if (u.changefreq) row.changefreq = String(u.changefreq);
            if (u.priority !== undefined) row.priority = Number(u.priority);
            const images = arr(u.image).map((i) => i.loc).filter(Boolean);
            if (images.length) row.images = images;
            const videos = arr(u.video).map((v) => ({ title: v.title, thumbnail: v.thumbnail_loc, content: v.content_loc || v.player_loc })).filter((v) => v.title || v.content);
            if (videos.length) row.videos = videos;
            if (u.news) row.news = { title: u.news.title, publicationDate: u.news.publication_date };
            return row;
        }).filter((r) => r.loc);
        return { kind: 'urlset', urls };
    }
    return { kind: 'unknown' };
}

export function sitemapsFromRobots(text) {
    return text.split(/\r?\n/).map((l) => l.match(/^\s*sitemap\s*:\s*(\S+)/i)).filter(Boolean).map((m) => m[1]);
}

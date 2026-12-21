import { Actor, log } from 'apify';
import { decodeBody, parseSitemap, sitemapsFromRobots } from './sitemap.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { websites = [], maxUrls = 10000, urlFilter = '', maxSitemaps = 500 } = input;

const filterRe = urlFilter ? new RegExp(urlFilter, 'i') : null;
const UA = 'Mozilla/5.0 (compatible; SitemapUrlExtractor/1.0; +https://apify.com)';

async function get(url) {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, text: res.ok ? decodeBody(buf, url) : '' };
}

let totalPushed = 0;
let stop = false;
const summary = [];

for (const raw of websites) {
    if (stop) break;
    let start = String(typeof raw === 'string' ? raw : raw?.url || '').trim();
    if (!start) continue;
    if (!/^https?:\/\//i.test(start)) start = `https://${start}`;
    const base = new URL(start);

    // Seed: an explicit sitemap URL, else robots.txt entries, else common paths.
    let seeds = [];
    if (/\.xml(\.gz)?$|sitemap/i.test(base.pathname)) seeds = [base.href];
    else {
        try {
            const robots = await get(new URL('/robots.txt', base).href);
            if (robots.status < 400) seeds = sitemapsFromRobots(robots.text);
        } catch { /* ignore */ }
        if (seeds.length === 0) seeds = ['/sitemap.xml', '/sitemap_index.xml', '/sitemap-index.xml', '/wp-sitemap.xml'].map((p) => new URL(p, base).href);
    }

    const queue = [...new Set(seeds)];
    const seen = new Set();
    const seenUrls = new Set();
    const site = { website: base.origin, sitemapsFound: [], sitemapsFailed: [], urlCount: 0 };

    while (queue.length && seen.size < maxSitemaps && !stop) {
        const sm = queue.shift();
        if (seen.has(sm)) continue;
        seen.add(sm);
        let res;
        try {
            res = await get(sm);
        } catch (e) {
            site.sitemapsFailed.push({ url: sm, error: e.message });
            continue;
        }
        if (res.status >= 400) {
            if (!seeds.includes(sm) || seeds.length === 1) site.sitemapsFailed.push({ url: sm, status: res.status });
            continue;
        }
        const parsed = parseSitemap(res.text);
        if (parsed.kind === 'index') {
            site.sitemapsFound.push(sm);
            for (const s of parsed.sitemaps) queue.push(s.loc);
        } else if (parsed.kind === 'urlset' || parsed.kind === 'text') {
            site.sitemapsFound.push(sm);
            const batch = [];
            for (const u of parsed.urls) {
                if (seenUrls.has(u.loc)) continue;
                if (filterRe && !filterRe.test(u.loc)) continue;
                seenUrls.add(u.loc);
                batch.push({ website: base.origin, url: u.loc, ...u, loc: undefined, sitemap: sm });
            }
            for (const row of batch) {
                if (totalPushed >= maxUrls) {
                    stop = true;
                    break;
                }
                delete row.loc;
                const charge = await Actor.pushData(row, 'url-extracted');
                totalPushed += 1;
                site.urlCount += 1;
                if (charge?.eventChargeLimitReached) {
                    stop = true;
                    log.info('Spending limit reached; stopping.');
                    break;
                }
            }
        }
    }
    if (site.sitemapsFound.length === 0) site.note = 'No sitemap found in robots.txt or at the usual locations.';
    log.info(`${site.website}: ${site.urlCount} URLs from ${site.sitemapsFound.length} sitemap(s).`);
    summary.push(site);
}

await Actor.setValue('SUMMARY', { totalUrls: totalPushed, stoppedEarly: stop, websites: summary });
log.info(`Done: ${totalPushed} URLs.`);
await Actor.exit();

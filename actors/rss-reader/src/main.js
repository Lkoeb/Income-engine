import { Actor, log } from 'apify';
import { parseFeed, discoverFeeds, isFeed } from './feed.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { feeds = [], maxItemsPerFeed = 50, since = '', includeContent = true, keyword = '' } = input;
const sinceTs = since ? Date.parse(since) : null;
const kw = keyword ? keyword.toLowerCase() : '';
const UA = 'Mozilla/5.0 (compatible; RSSFeedReader/1.0; +https://apify.com)';

const get = async (url) => {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    return { status: res.status, body: await res.text(), url: res.url };
};

let total = 0;
let stop = false;
const summary = [];
for (const raw of feeds) {
    if (stop) break;
    let url = String(typeof raw === 'string' ? raw : raw?.url || '').trim();
    if (!url) continue;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try {
        let r = await get(url);
        if (r.status >= 400) throw new Error(`HTTP ${r.status}`);
        if (!isFeed(r.body)) {
            const found = discoverFeeds(r.body, r.url);
            if (!found.length) throw new Error('No feed found at this URL or linked from it.');
            url = found[0];
            r = await get(url);
        }
        const { feed, items } = parseFeed(r.body, url);
        let kept = items
            .filter((it) => !sinceTs || (it.published && Date.parse(it.published) >= sinceTs))
            .filter((it) => !kw || `${it.title} ${it.contentText}`.toLowerCase().includes(kw))
            .slice(0, maxItemsPerFeed);
        let n = 0;
        for (const it of kept) {
            if (!includeContent) { delete it.contentHtml; delete it.contentText; }
            const charge = await Actor.pushData({ feedTitle: feed.title, feedUrl: feed.feedUrl, siteUrl: feed.siteUrl, ...it }, 'item-extracted');
            n += 1; total += 1;
            if (charge?.eventChargeLimitReached) { stop = true; break; }
        }
        summary.push({ input: raw, feedUrl: url, format: feed.format, title: feed.title, itemsInFeed: items.length, itemsReturned: n });
        log.info(`${feed.title || url}: ${n} item(s).`);
    } catch (e) {
        summary.push({ input: raw, error: e.message });
        log.warning(`${url}: ${e.message}`);
    }
}
await Actor.setValue('SUMMARY', { totalItems: total, feeds: summary, stoppedEarlyForBudget: stop });
await Actor.exit();

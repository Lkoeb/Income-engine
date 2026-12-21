import { Actor, log } from 'apify';
import { CheerioCrawler } from 'crawlee';
import { extractContacts, contactPageLinks } from './extract.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { websites = [], maxPagesPerSite = 5, maxConcurrency = 10, useProxy = false } = input;

const sites = [...new Set(websites.map((x) => {
    let s = String(typeof x === 'string' ? x : x?.url || '').trim();
    if (!s) return null;
    if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
    try { return new URL(s).href; } catch { return null; }
}).filter(Boolean))];
if (sites.length === 0) throw new Error('Add at least one website in "websites".');

const agg = new Map(); // site -> { emails:Set, phones:Set, socials:{}, pages:[] , pending }
const done = new Set();
let stop = false;
const proxyConfiguration = useProxy ? await Actor.createProxyConfiguration() : undefined;

async function finish(site) {
    if (done.has(site) || stop) return;
    done.add(site);
    const a = agg.get(site);
    const row = {
        website: site,
        domain: new URL(site).hostname.replace(/^www\./, ''),
        emails: [...a.emails],
        phones: [...a.phones],
        socials: a.socials,
        pagesChecked: a.pages,
        found: a.emails.size + a.phones.size + Object.keys(a.socials).length > 0,
        checkedAt: new Date().toISOString(),
    };
    if (a.error && a.pages.length === 0) {
        await Actor.pushData({ website: site, error: a.error });
        return;
    }
    const charge = await Actor.pushData(row, 'site-processed');
    if (charge?.eventChargeLimitReached) {
        stop = true;
        log.info('Spending limit reached; stopping.');
    }
}

function touch(site) {
    if (!agg.has(site)) agg.set(site, { emails: new Set(), phones: new Set(), socials: {}, pages: [], pending: 0 });
    return agg.get(site);
}

const crawler = new CheerioCrawler({
    maxConcurrency,
    proxyConfiguration,
    maxRequestRetries: 1,
    requestHandlerTimeoutSecs: 40,
    async requestHandler({ request, $, body, crawler: c }) {
        const { site, isHome } = request.userData;
        const a = touch(site);
        a.pages.push(request.loadedUrl || request.url);
        const found = extractContacts($, String(body || ''));
        found.emails.forEach((e) => a.emails.add(e));
        found.phones.forEach((p) => a.phones.add(p));
        for (const [k, v] of Object.entries(found.socials)) if (!a.socials[k]) a.socials[k] = v;
        if (isHome && !stop) {
            const links = contactPageLinks($, request.loadedUrl || request.url, Math.max(0, maxPagesPerSite - 1));
            a.pending += links.length;
            await c.addRequests(links.map((url) => ({ url, userData: { site, isHome: false } })));
        }
        if (!isHome) a.pending -= 1;
        if (a.pending <= 0) await finish(site);
    },
    async failedRequestHandler({ request }, error) {
        const { site, isHome } = request.userData;
        const a = touch(site);
        if (isHome) a.error = error.message.split('\n')[0].slice(0, 200);
        else a.pending -= 1;
        if (isHome || a.pending <= 0) await finish(site);
    },
});

await crawler.run(sites.map((url) => ({ url, userData: { site: url, isHome: true } })));
for (const site of sites) if (agg.has(site)) await finish(site);
log.info(`Done: ${done.size} site(s).`);
await Actor.exit();

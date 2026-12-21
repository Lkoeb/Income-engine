import { Actor, log } from 'apify';
import { CheerioCrawler } from 'crawlee';
import { analyze } from './extract.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { urls = [], crawlSameDomain = false, maxPages = 50, includeRawData = true, maxConcurrency = 5, useProxy = false } = input;

const list = [...new Set(urls.map((u) => (typeof u === 'string' ? u : u?.url)).filter(Boolean).map((u) => u.trim()))];
if (list.length === 0) throw new Error('Add at least one URL in "urls".');
const hosts = new Set(list.map((u) => new URL(u).hostname));

let stop = false;
let audited = 0;
const pages = [];
const proxyConfiguration = useProxy ? await Actor.createProxyConfiguration() : undefined;

const crawler = new CheerioCrawler({
    maxRequestsPerCrawl: crawlSameDomain ? maxPages : list.length,
    maxConcurrency,
    proxyConfiguration,
    maxRequestRetries: 2,
    async requestHandler({ request, $, enqueueLinks, crawler: c }) {
        if (stop || audited >= maxPages) return;
        audited += 1;
        const result = analyze($, request.loadedUrl || request.url);
        if (!includeRawData) {
            delete result.jsonLd;
            delete result.microdata;
        }
        pages.push(result);
        const charge = await Actor.pushData(result, 'page-checked');
        if (charge?.eventChargeLimitReached) {
            stop = true;
            log.info('Spending limit reached; stopping.');
            await c.autoscaledPool?.abort();
            return;
        }
        if (crawlSameDomain) {
            await enqueueLinks({ strategy: 'same-hostname', transformRequestFunction: (r) => (hosts.has(new URL(r.url).hostname) ? r : false) });
        }
    },
    async failedRequestHandler({ request }, error) {
        await Actor.pushData({ url: request.url, error: error.message.split('\n')[0].slice(0, 200) });
    },
});

await crawler.run(list);

const typeCounts = {};
for (const p of pages) for (const t of p.types) typeCounts[t] = (typeCounts[t] || 0) + 1;
const summary = {
    pagesChecked: pages.length,
    pagesWithStructuredData: pages.filter((p) => p.hasStructuredData).length,
    pagesWithErrors: pages.filter((p) => p.errorCount > 0).map((p) => ({ url: p.url, errors: p.errorCount })),
    totalErrors: pages.reduce((n, p) => n + p.errorCount, 0),
    totalWarnings: pages.reduce((n, p) => n + p.warningCount, 0),
    typesFound: Object.fromEntries(Object.entries(typeCounts).sort((a, b) => b[1] - a[1])),
    pagesWithoutStructuredData: pages.filter((p) => !p.hasStructuredData).map((p) => p.url),
    stoppedEarlyForBudget: stop,
};
await Actor.setValue('SUMMARY', summary);
log.info(`Done: ${pages.length} pages, ${summary.totalErrors} errors, ${summary.totalWarnings} warnings.`);
await Actor.exit();

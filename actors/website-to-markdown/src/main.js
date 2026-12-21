import { Actor, log } from 'apify';
import { CheerioCrawler } from 'crawlee';
import { toMarkdown, chunk } from './convert.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const {
    urls = [],
    crawlSameDomain = false,
    maxPages = 20,
    onlyMainContent = true,
    keepImages = true,
    keepLinks = true,
    chunkSize = 0,
    maxConcurrency = 5,
    useProxy = false,
} = input;

const list = [...new Set(urls.map((u) => (typeof u === 'string' ? u : u?.url)).filter(Boolean).map((u) => u.trim()))];
if (list.length === 0) throw new Error('Add at least one URL in "urls".');
const hosts = new Set(list.map((u) => new URL(u).hostname));

let done = 0;
let stop = false;
const proxyConfiguration = useProxy ? await Actor.createProxyConfiguration() : undefined;

const crawler = new CheerioCrawler({
    maxRequestsPerCrawl: crawlSameDomain ? maxPages : list.length,
    maxConcurrency,
    proxyConfiguration,
    maxRequestRetries: 2,
    async requestHandler({ request, response, $, enqueueLinks, crawler: c }) {
        if (stop || done >= maxPages) return;
        const type = String(response.headers['content-type'] || '');
        if (!type.includes('html')) return;
        if (crawlSameDomain) {
            await enqueueLinks({ strategy: 'same-hostname', transformRequestFunction: (r) => (hosts.has(new URL(r.url).hostname) ? r : false) });
        }
        done += 1;
        const page = toMarkdown($, request.loadedUrl || request.url, { onlyMainContent, keepImages, keepLinks });
        if (chunkSize > 0) page.chunks = chunk(page.markdown, chunkSize);
        page.crawledAt = new Date().toISOString();
        const charge = await Actor.pushData(page, 'page-converted');
        if (charge?.eventChargeLimitReached) {
            stop = true;
            log.info('Spending limit reached; stopping.');
            await c.autoscaledPool?.abort();
        }
    },
    async failedRequestHandler({ request }, error) {
        await Actor.pushData({ url: request.url, error: error.message.split('\n')[0].slice(0, 200) });
    },
});

await crawler.run(list);
log.info(`Done: ${done} page(s) converted.`);
await Actor.exit();

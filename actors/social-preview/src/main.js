import { Actor, log } from 'apify';
import { CheerioCrawler } from 'crawlee';
import { readPreview, checkImage } from './preview.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { urls = [], checkImages = true, maxConcurrency = 10, useProxy = false } = input;
const list = [...new Set(urls.map((u) => (typeof u === 'string' ? u : u?.url)).filter(Boolean).map((u) => u.trim()))];
if (list.length === 0) throw new Error('Add at least one URL in "urls".');

let stop = false;
const proxyConfiguration = useProxy ? await Actor.createProxyConfiguration() : undefined;
const crawler = new CheerioCrawler({
    maxConcurrency,
    proxyConfiguration,
    maxRequestRetries: 1,
    async requestHandler({ request, $, crawler: c }) {
        if (stop) return;
        const r = readPreview($, request.loadedUrl || request.url);
        if (checkImages && r.shown.image) {
            r.image = await checkImage(r.shown.image);
            if (!r.image.reachable) { r.issues.push('The preview image could not be loaded.'); r.issueCount += 1; }
            else if (r.image.isImage === false) { r.issues.push(`The preview image URL returns ${r.image.contentType}, not an image.`); r.issueCount += 1; }
            else if (r.image.bytes && r.image.bytes > 8 * 1024 * 1024) { r.issues.push('The preview image is over 8 MB; some platforms skip it.'); r.issueCount += 1; }
        }
        r.ok = r.issueCount === 0;
        r.checkedAt = new Date().toISOString();
        const charge = await Actor.pushData(r, 'url-checked');
        if (charge?.eventChargeLimitReached) { stop = true; log.info('Spending limit reached; stopping.'); await c.autoscaledPool?.abort(); }
    },
    async failedRequestHandler({ request }, error) {
        await Actor.pushData({ url: request.url, error: error.message.split('\n')[0].slice(0, 200) });
    },
});
await crawler.run(list);
log.info('Done.');
await Actor.exit();

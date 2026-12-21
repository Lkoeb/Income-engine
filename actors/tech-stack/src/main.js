import { Actor, log } from 'apify';
import { CheerioCrawler } from 'crawlee';
import { detect, summarizeByCategory, socialProfiles } from './detect.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { websites = [], includeSocialProfiles = true, maxConcurrency = 10, useProxy = false } = input;

const normalize = (raw) => {
    let s = String(typeof raw === 'string' ? raw : raw?.url || '').trim();
    if (!s) return null;
    if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
    try {
        return new URL(s).href;
    } catch {
        return null;
    }
};
const sites = [...new Set(websites.map(normalize).filter(Boolean))];
if (sites.length === 0) throw new Error('Add at least one website in "websites".');
log.info(`Analyzing ${sites.length} website(s).`);

let stop = false;
const proxyConfiguration = useProxy ? await Actor.createProxyConfiguration() : undefined;
const errorCodes = Array.from({ length: 200 }, (_, i) => 400 + i);

const crawler = new CheerioCrawler({
    maxConcurrency,
    proxyConfiguration,
    maxRequestRetries: 2,
    requestHandlerTimeoutSecs: 45,
    ignoreHttpErrorStatusCodes: errorCodes,
    async requestHandler({ request, response, body, $, crawler: c }) {
        if (stop) return;
        const html = String(body || '');
        const statusCode = response.statusCode;
        if (statusCode >= 400) {
            await Actor.pushData({ website: request.userData.site, url: request.url, statusCode, error: `HTTP ${statusCode}` });
            return;
        }
        const technologies = detect(html, $, response.headers);
        const row = {
            website: request.userData.site,
            finalUrl: request.loadedUrl || request.url,
            statusCode,
            title: ($('title').first().text() || '').trim(),
            technologyCount: technologies.length,
            technologies,
            byCategory: summarizeByCategory(technologies),
            technologyNames: technologies.map((t) => t.name).join(', '),
        };
        if (includeSocialProfiles) row.socialProfiles = socialProfiles($);
        row.checkedAt = new Date().toISOString();
        const charge = await Actor.pushData(row, 'site-analyzed');
        if (charge?.eventChargeLimitReached) {
            stop = true;
            log.info('Spending limit reached; stopping.');
            await c.autoscaledPool?.abort();
        }
    },
    async failedRequestHandler({ request }, error) {
        await Actor.pushData({ website: request.userData.site, url: request.url, error: error.message.split('\n')[0].slice(0, 200) });
    },
});

await crawler.run(sites.map((s) => ({ url: s, userData: { site: s } })));
log.info('Done.');
await Actor.exit();

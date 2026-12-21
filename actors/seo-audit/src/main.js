import { Actor, log } from 'apify';
import { CheerioCrawler } from 'crawlee';
import { analyzePage, findDuplicates, scoreSite, resolve, safeHost } from './analyze.js';
import { renderReport } from './report.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const {
    startUrl,
    maxPages = 50,
    checkExternalLinks = false,
    maxConcurrency = 5,
    useProxy = false,
} = input;

if (!startUrl) throw new Error('Input "startUrl" is required, for example https://example.com');
const root = new URL(startUrl);
const rootHost = safeHost(root.href);

const pages = [];
const brokenLinks = [];
const referrers = new Map(); // url -> Set of pages linking to it
const externalToCheck = new Map(); // url -> Set of referring pages
let budgetExhausted = false;

const errorCodes = Array.from({ length: 200 }, (_, i) => 400 + i);
const proxyConfiguration = useProxy ? await Actor.createProxyConfiguration() : undefined;

const crawler = new CheerioCrawler({
    maxRequestsPerCrawl: maxPages,
    maxConcurrency,
    proxyConfiguration,
    ignoreHttpErrorStatusCodes: errorCodes,
    requestHandlerTimeoutSecs: 60,
    preNavigationHooks: [(ctx) => { ctx.request.userData.startedAt = Date.now(); }],
    async requestHandler({ request, response, $, crawler: c }) {
        if (budgetExhausted) return;
        const statusCode = response.statusCode;
        const loadTimeMs = Date.now() - (request.userData.startedAt || Date.now());
        const finalUrl = request.loadedUrl || request.url;

        if (statusCode >= 400) {
            for (const from of referrers.get(request.url) || []) {
                brokenLinks.push({ url: request.url, statusCode, foundOn: from, type: 'internal' });
            }
        }

        const contentType = String(response.headers['content-type'] || '');
        if (!contentType.includes('html')) return;

        // Hard cap: crawlee can finish a few in-flight requests past maxRequestsPerCrawl,
        // and users pay per page, so never audit (or charge) more than maxPages.
        if (pages.length >= maxPages) return;
        const result = analyzePage($, { url: request.url, statusCode, loadTimeMs, finalUrl });
        pages.push(result);
        const charge = await Actor.pushData(result, 'page-audited');
        if (charge?.eventChargeLimitReached) {
            budgetExhausted = true;
            log.info('Spending limit reached; finishing with the pages audited so far.');
            await c.autoscaledPool?.abort();
            return;
        }

        if (statusCode >= 400) return;
        const toEnqueue = [];
        $('a[href]').each((_, el) => {
            const abs = resolve($(el).attr('href'), finalUrl);
            if (!abs) return;
            if (safeHost(abs) === rootHost) {
                if (!referrers.has(abs)) referrers.set(abs, new Set());
                referrers.get(abs).add(request.url);
                toEnqueue.push(abs);
            } else if (checkExternalLinks) {
                if (!externalToCheck.has(abs)) externalToCheck.set(abs, new Set());
                externalToCheck.get(abs).add(request.url);
            }
        });
        await c.addRequests(toEnqueue.map((url) => ({ url })));
    },
    failedRequestHandler({ request }, error) {
        for (const from of referrers.get(request.url) || ['(start URL)']) {
            brokenLinks.push({ url: request.url, statusCode: null, error: error.message.slice(0, 200), foundOn: from, type: 'internal' });
        }
    },
});

await crawler.run([root.href]);

if (checkExternalLinks && !budgetExhausted) {
    const urls = [...externalToCheck.keys()].slice(0, 500);
    log.info(`Checking ${urls.length} external links.`);
    const queue = [...urls];
    const worker = async () => {
        while (queue.length) {
            const url = queue.shift();
            const status = await headStatus(url);
            if (status === null || status >= 400) {
                for (const from of externalToCheck.get(url)) {
                    brokenLinks.push({ url, statusCode: status, foundOn: from, type: 'external' });
                }
            }
        }
    };
    await Promise.all(Array.from({ length: 10 }, worker));
}

const summary = {
    startUrl: root.href,
    pagesAudited: pages.length,
    score: scoreSite(pages, brokenLinks),
    issuesBySeverity: countBy(pages.flatMap((p) => p.issues), 'severity'),
    issuesByType: countBy(pages.flatMap((p) => p.issues), 'code'),
    brokenLinks,
    duplicateTitles: findDuplicates(pages, 'title'),
    duplicateMetaDescriptions: findDuplicates(pages, 'metaDescription'),
    stoppedEarlyForBudget: budgetExhausted,
    generatedAt: new Date().toISOString(),
};

await Actor.setValue('SUMMARY', summary);
await Actor.setValue('REPORT', renderReport(summary, pages), { contentType: 'text/html; charset=utf-8' });
log.info(`Done. ${pages.length} pages audited, score ${summary.score}/100, ${brokenLinks.length} broken links.`);

await Actor.exit();

function countBy(items, key) {
    const out = {};
    for (const i of items) out[i[key]] = (out[i[key]] || 0) + 1;
    return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
}

async function headStatus(url) {
    try {
        const ctrl = AbortSignal.timeout(15000);
        let res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: ctrl });
        if (res.status === 405 || res.status === 403) {
            res = await fetch(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(15000) });
        }
        return res.status;
    } catch {
        return null;
    }
}

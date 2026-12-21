import { Actor, log } from 'apify';
import { parseResult, rating } from './parse.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const {
    urls = [],
    strategy = 'mobile',
    categories = ['performance', 'accessibility', 'best-practices', 'seo'],
    apiKey,
    maxConcurrency = 4,
} = input;

const key = apiKey || process.env.PSI_API_KEY;
const list = [...new Set(urls.map((u) => (typeof u === 'string' ? u : u?.url)).filter(Boolean).map((u) => u.trim()))];
if (list.length === 0) throw new Error('Add at least one URL in "urls".');
const strategies = strategy === 'both' ? ['mobile', 'desktop'] : [strategy];

const jobs = list.flatMap((url) => strategies.map((s) => ({ url, strategy: s })));
log.info(`Checking ${list.length} URL(s) x ${strategies.length} strategy = ${jobs.length} test(s).`);

let stop = false;
let ok = 0;
let failed = 0;
const rows = [];

async function runOne({ url, strategy: s }) {
    const params = new URLSearchParams({ url, strategy: s });
    for (const c of categories) params.append('category', c.toUpperCase().replace('-', '_'));
    if (key) params.set('key', key);
    const endpoint = `${process.env.PSI_ENDPOINT || 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'}?${params}`;

    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const res = await fetch(endpoint, { signal: AbortSignal.timeout(120000) });
            if (res.status === 429 || res.status >= 500) {
                await new Promise((r) => setTimeout(r, 5000 * attempt));
                continue;
            }
            const data = await res.json();
            if (!res.ok) {
                return { url, strategy: s, error: data?.error?.message || `HTTP ${res.status}` };
            }
            return parseResult(url, s, data);
        } catch (e) {
            if (attempt === 3) return { url, strategy: s, error: e.message };
        }
    }
    return { url, strategy: s, error: 'PageSpeed API kept rate limiting or failing. Try again later or add your own API key.' };
}

const queue = [...jobs];
async function worker() {
    while (queue.length && !stop) {
        const job = queue.shift();
        const row = await runOne(job);
        if (row.error) {
            failed += 1;
            await Actor.pushData(row); // failed checks are not charged
            continue;
        }
        row.performanceRating = rating(row.performanceScore);
        ok += 1;
        rows.push(row);
        const charge = await Actor.pushData(row, 'url-checked');
        if (charge?.eventChargeLimitReached) {
            stop = true;
            log.info('Spending limit reached; stopping.');
        }
    }
}
await Promise.all(Array.from({ length: Math.min(maxConcurrency, jobs.length) }, worker));

const avg = (k) => {
    const v = rows.map((r) => r[k]).filter((x) => typeof x === 'number');
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
};
const summary = {
    tested: ok,
    failed,
    averagePerformanceScore: avg('performanceScore'),
    averageLargestContentfulPaintMs: avg('largestContentfulPaintMs'),
    slowestPages: [...rows].sort((a, b) => (a.performanceScore ?? 101) - (b.performanceScore ?? 101)).slice(0, 10)
        .map((r) => ({ url: r.url, strategy: r.strategy, performanceScore: r.performanceScore })),
    passingCoreWebVitals: rows.filter((r) => r.coreWebVitalsAssessment === 'FAST').length,
    stoppedEarlyForBudget: stop,
};
await Actor.setValue('SUMMARY', summary);
log.info(`Done: ${ok} checked, ${failed} failed, average performance ${summary.averagePerformanceScore}.`);
await Actor.exit();

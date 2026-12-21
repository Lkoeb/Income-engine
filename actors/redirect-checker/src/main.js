import { Actor, log } from 'apify';
import { trace } from './trace.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { urls = [], maxHops = 10, userAgent = 'Mozilla/5.0 (compatible; BulkRedirectChecker/1.0; +https://apify.com)', maxConcurrency = 10 } = input;

// Each line is "url" or "url, expected final url" (for migration checks).
const jobs = [];
const seen = new Set();
for (const raw of urls) {
    const line = String(typeof raw === 'string' ? raw : raw?.url || '').trim();
    if (!line) continue;
    const [u, expected] = line.split(/[,\t]\s*/);
    let url = u.trim();
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    if (seen.has(url)) continue;
    seen.add(url);
    jobs.push({ url, expected: expected?.trim() || undefined });
}
if (jobs.length === 0) throw new Error('Add at least one URL in "urls".');

let stop = false;
const summary = { checked: 0, ok: 0, withIssues: 0, loops: 0, errors: 0 };
const queue = [...jobs];
async function worker() {
    while (queue.length && !stop) {
        const job = queue.shift();
        const r = await trace(job.url, { maxHops, userAgent, expectedFinal: job.expected });
        r.checkedAt = new Date().toISOString();
        summary.checked += 1;
        if (r.ok) summary.ok += 1; else summary.withIssues += 1;
        if (r.loop) summary.loops += 1;
        if (r.finalStatus === null && !r.loop) summary.errors += 1;
        const charge = await Actor.pushData(r, 'url-traced');
        if (charge?.eventChargeLimitReached) { stop = true; log.info('Spending limit reached; stopping.'); }
    }
}
await Promise.all(Array.from({ length: Math.min(maxConcurrency, jobs.length) }, worker));
await Actor.setValue('SUMMARY', { ...summary, stoppedEarlyForBudget: stop });
log.info(`Done: ${JSON.stringify(summary)}`);
await Actor.exit();

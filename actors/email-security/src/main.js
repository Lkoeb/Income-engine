import { Actor, log } from 'apify';
import dns from 'node:dns/promises';
import { checkDomain, DKIM_SELECTORS } from './check.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { domains = [], extraDkimSelectors = [], maxConcurrency = 10 } = input;

const list = [...new Set(domains.map((x) => String(typeof x === 'string' ? x : x?.url || '').trim().toLowerCase()).filter(Boolean))];
if (list.length === 0) throw new Error('Add at least one domain in "domains".');
const selectors = [...new Set([...DKIM_SELECTORS, ...extraDkimSelectors.map((s) => String(s).trim()).filter(Boolean)])];

const resolver = new dns.Resolver({ timeout: 5000, tries: 2 });
resolver.setServers(['1.1.1.1', '8.8.8.8']);

let stop = false;
const queue = [...list];
const grades = {};

async function worker() {
    while (queue.length && !stop) {
        const domain = queue.shift();
        let row;
        try {
            row = await checkDomain(resolver, domain, { dkimSelectors: selectors });
        } catch (e) {
            await Actor.pushData({ domain, error: `DNS lookup failed: ${e.code || e.message}` });
            continue;
        }
        row.checkedAt = new Date().toISOString();
        grades[row.grade] = (grades[row.grade] || 0) + 1;
        const charge = await Actor.pushData(row, 'domain-checked');
        if (charge?.eventChargeLimitReached) {
            stop = true;
            log.info('Spending limit reached; stopping.');
        }
    }
}
await Promise.all(Array.from({ length: Math.min(maxConcurrency, list.length) }, worker));

await Actor.setValue('SUMMARY', { domains: list.length, grades, stoppedEarlyForBudget: stop });
log.info(`Done. Grades: ${JSON.stringify(grades)}`);
await Actor.exit();

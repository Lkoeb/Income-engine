import { Actor, log } from 'apify';
import { evaluate } from './robots.js';

await Actor.init();

const input = (await Actor.getInput()) || {};
const { websites = [], paths = ['/'], maxConcurrency = 10 } = input;

const list = [...new Set(websites.map((x) => {
    let s = String(typeof x === 'string' ? x : x?.url || '').trim();
    if (!s) return null;
    if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
    try { return new URL(s).origin; } catch { return null; }
}).filter(Boolean))];
if (list.length === 0) throw new Error('Add at least one website in "websites".');
const checkPaths = (paths.length ? paths : ['/']).map((p) => (String(p).startsWith('/') ? String(p) : `/${p}`));
const UA = 'Mozilla/5.0 (compatible; AICrawlerAccessChecker/1.0; +https://apify.com)';

async function fetchText(url) {
    try {
        const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
        const text = res.ok ? await res.text() : '';
        return { status: res.status, text, headers: res.headers };
    } catch (e) {
        return { status: null, text: '', error: e.cause?.code || e.message };
    }
}

let stop = false;
const queue = [...list];

async function worker() {
    while (queue.length && !stop) {
        const origin = queue.shift();
        const robots = await fetchText(`${origin}/robots.txt`);
        if (robots.status === null) {
            await Actor.pushData({ website: origin, error: `Could not reach the site: ${robots.error}` });
            continue;
        }
        // A 4xx robots.txt means everything is allowed (RFC 9309); 5xx means assume blocked.
        const unreachable = robots.status >= 500;
        const bots = evaluate(unreachable ? 'User-agent: *\nDisallow: /' : robots.status < 400 ? robots.text : '', { paths: checkPaths });
        const llms = await fetchText(`${origin}/llms.txt`);
        const home = await fetchText(origin);
        const xRobots = home.headers?.get?.('x-robots-tag') || null;
        const ai = bots.filter((b) => !/^(Googlebot|Bingbot)$/.test(b.bot));
        const row = {
            website: origin,
            robotsTxtStatus: robots.status,
            robotsTxtFound: robots.status !== null && robots.status < 400,
            aiBotsAllowed: ai.filter((b) => b.access === 'allowed').map((b) => b.bot),
            aiBotsBlocked: ai.filter((b) => b.access === 'blocked').map((b) => b.bot),
            aiBotsPartial: ai.filter((b) => b.access === 'partial').map((b) => b.bot),
            blocksAllAiTraining: ['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot'].every((n) => ai.find((b) => b.bot === n)?.access === 'blocked'),
            hasLlmsTxt: llms.status === 200 && llms.text.trim().length > 0 && !/<html/i.test(llms.text.slice(0, 200)),
            xRobotsTag: xRobots,
            bots,
            note: unreachable ? 'robots.txt returned a server error, so crawlers treat the site as fully blocked.' : null,
            checkedAt: new Date().toISOString(),
        };
        const charge = await Actor.pushData(row, 'site-checked');
        if (charge?.eventChargeLimitReached) {
            stop = true;
            log.info('Spending limit reached; stopping.');
        }
    }
}
await Promise.all(Array.from({ length: Math.min(maxConcurrency, list.length) }, worker));
log.info('Done.');
await Actor.exit();

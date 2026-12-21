// Robots.txt parsing and matching per RFC 9309 (longest match wins, Allow wins ties).

export const AI_BOTS = [
    { agent: 'GPTBot', owner: 'OpenAI', purpose: 'Model training' },
    { agent: 'OAI-SearchBot', owner: 'OpenAI', purpose: 'ChatGPT search results' },
    { agent: 'ChatGPT-User', owner: 'OpenAI', purpose: 'Fetches pages for ChatGPT users' },
    { agent: 'ClaudeBot', owner: 'Anthropic', purpose: 'Model training' },
    { agent: 'Claude-SearchBot', owner: 'Anthropic', purpose: 'Claude search results' },
    { agent: 'Claude-User', owner: 'Anthropic', purpose: 'Fetches pages for Claude users' },
    { agent: 'Google-Extended', owner: 'Google', purpose: 'Gemini training and grounding' },
    { agent: 'Applebot-Extended', owner: 'Apple', purpose: 'Apple AI training' },
    { agent: 'PerplexityBot', owner: 'Perplexity', purpose: 'Perplexity search results' },
    { agent: 'Perplexity-User', owner: 'Perplexity', purpose: 'Fetches pages for Perplexity users' },
    { agent: 'CCBot', owner: 'Common Crawl', purpose: 'Open web dataset used for AI training' },
    { agent: 'Bytespider', owner: 'ByteDance', purpose: 'AI training' },
    { agent: 'meta-externalagent', owner: 'Meta', purpose: 'AI training' },
    { agent: 'Amazonbot', owner: 'Amazon', purpose: 'Alexa and AI answers' },
    { agent: 'cohere-ai', owner: 'Cohere', purpose: 'AI training' },
    { agent: 'DuckAssistBot', owner: 'DuckDuckGo', purpose: 'DuckAssist answers' },
    { agent: 'Googlebot', owner: 'Google', purpose: 'Search indexing (reference)' },
    { agent: 'Bingbot', owner: 'Microsoft', purpose: 'Search indexing, also feeds Copilot (reference)' },
];

export function parseRobots(text) {
    const groups = [];
    let current = null;
    let lastWasAgent = false;
    const sitemaps = [];
    for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.replace(/#.*$/, '').trim();
        if (!line) continue;
        const idx = line.indexOf(':');
        if (idx < 0) continue;
        const key = line.slice(0, idx).trim().toLowerCase();
        const value = line.slice(idx + 1).trim();
        if (key === 'user-agent') {
            if (!lastWasAgent || !current) {
                current = { agents: [], rules: [] };
                groups.push(current);
            }
            current.agents.push(value.toLowerCase());
            lastWasAgent = true;
            continue;
        }
        lastWasAgent = false;
        if (key === 'sitemap') sitemaps.push(value);
        else if ((key === 'allow' || key === 'disallow') && current) current.rules.push({ type: key, path: value });
    }
    return { groups, sitemaps };
}

// Pick the group for an agent: exact product-token match, else '*'.
export function groupFor(parsed, agent) {
    const a = agent.toLowerCase();
    const matching = parsed.groups.filter((g) => g.agents.includes(a));
    if (matching.length) return { specific: true, rules: matching.flatMap((g) => g.rules) };
    const star = parsed.groups.filter((g) => g.agents.includes('*'));
    return { specific: false, rules: star.flatMap((g) => g.rules) };
}

function patternToRegex(path) {
    const anchored = path.endsWith('$');
    const body = (anchored ? path.slice(0, -1) : path).split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
    return new RegExp(`^${body}${anchored ? '$' : ''}`);
}

export function isAllowed(rules, urlPath) {
    let best = null;
    for (const r of rules) {
        if (r.path === '') continue; // "Disallow:" with no path allows everything
        if (!patternToRegex(r.path).test(urlPath)) continue;
        const len = r.path.length;
        if (!best || len > best.len || (len === best.len && r.type === 'allow')) best = { len, type: r.type, path: r.path };
    }
    return { allowed: !best || best.type === 'allow', matchedRule: best ? `${best.type === 'allow' ? 'Allow' : 'Disallow'}: ${best.path}` : null };
}

export function evaluate(robotsText, { paths = ['/'], bots = AI_BOTS } = {}) {
    const parsed = parseRobots(robotsText || '');
    return bots.map((b) => {
        const g = groupFor(parsed, b.agent);
        const perPath = paths.map((p) => ({ path: p, ...isAllowed(g.rules, p) }));
        const allowedAll = perPath.every((x) => x.allowed);
        const blockedAll = perPath.every((x) => !x.allowed);
        return {
            bot: b.agent,
            owner: b.owner,
            purpose: b.purpose,
            access: allowedAll ? 'allowed' : blockedAll ? 'blocked' : 'partial',
            namedInRobots: g.specific,
            paths: perPath,
        };
    });
}

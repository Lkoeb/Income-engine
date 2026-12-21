// Follow redirects one hop at a time and describe the chain.
const REDIRECT = new Set([301, 302, 303, 307, 308]);

export async function trace(url, { fetchFn = fetch, maxHops = 10, userAgent, timeoutMs = 15000, expectedFinal } = {}) {
    const hops = [];
    const seen = new Set();
    let current = url;
    let final = null;
    let error = null;
    let loop = false;
    for (let i = 0; i <= maxHops; i++) {
        if (seen.has(current)) { loop = true; break; }
        seen.add(current);
        const t0 = Date.now();
        let res;
        try {
            res = await fetchFn(current, { method: 'GET', redirect: 'manual', headers: userAgent ? { 'user-agent': userAgent } : {}, signal: AbortSignal.timeout(timeoutMs) });
        } catch (e) {
            error = e.cause?.code || e.message;
            hops.push({ url: current, status: null, error, timeMs: Date.now() - t0 });
            break;
        }
        const location = res.headers.get('location');
        const hop = { url: current, status: res.status, timeMs: Date.now() - t0 };
        if (REDIRECT.has(res.status) && location) {
            const next = new URL(location, current).href;
            hop.location = next;
            hops.push(hop);
            current = next;
            continue;
        }
        hops.push(hop);
        final = { url: current, status: res.status };
        break;
    }
    const redirects = hops.filter((h) => h.location);
    const issues = [];
    if (loop) issues.push('Redirect loop.');
    if (!final && !loop && !error) issues.push(`More than ${maxHops} redirects.`);
    if (redirects.length > 1) issues.push(`Chain of ${redirects.length} redirects; point the first URL straight to the last.`);
    if (redirects.some((h) => h.status === 302 || h.status === 307)) issues.push('Uses a temporary redirect (302/307); use 301/308 if the move is permanent.');
    if (redirects.some((h) => h.url.startsWith('https://') && h.location.startsWith('http://'))) issues.push('Downgrades from https:// to insecure http://.');
    if (final && final.status >= 400) issues.push(`Ends in an error page (${final.status}).`);
    if (error) issues.push(`Request failed: ${error}.`);
    const result = {
        url,
        finalUrl: final?.url ?? null,
        finalStatus: final?.status ?? null,
        redirectCount: redirects.length,
        statusChain: hops.map((h) => h.status ?? 'error').join(' > '),
        hops,
        loop,
        totalTimeMs: hops.reduce((s, h) => s + h.timeMs, 0),
        issues,
    };
    if (expectedFinal) {
        result.expectedFinalUrl = expectedFinal;
        result.matchesExpected = normalize(final?.url) === normalize(expectedFinal);
        if (!result.matchesExpected) issues.push('Final URL does not match the expected URL.');
    }
    result.ok = issues.length === 0;
    return result;
}

function normalize(u) {
    if (!u) return '';
    try {
        const x = new URL(u);
        return `${x.protocol}//${x.host.toLowerCase()}${x.pathname.replace(/\/$/, '') || ''}${x.search}`;
    } catch {
        return u;
    }
}

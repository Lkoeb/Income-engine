import { SIGNATURES } from './signatures.js';

// html: raw page HTML; $: cheerio root; headers: object of lower-case header names.
export function detect(html, $, headers = {}) {
    const scripts = $('script[src]').map((_, el) => $(el).attr('src')).get();
    const metas = {};
    $('meta[name]').each((_, el) => {
        metas[String($(el).attr('name')).toLowerCase()] = $(el).attr('content') || '';
    });
    const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v.join(', ') : String(v ?? '')]));
    const setCookie = headers['set-cookie'];
    const cookieNames = (Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [])
        .map((c) => String(c).split('=')[0].trim());

    const found = [];
    for (const sig of SIGNATURES) {
        const evidence = [];
        if (sig.html && sig.html.test(html)) evidence.push('html');
        if (sig.script && scripts.some((s) => sig.script.test(s))) evidence.push('script');
        if (sig.meta && metas[sig.meta.name] && sig.meta.re.test(metas[sig.meta.name])) evidence.push(`meta:${sig.meta.name}`);
        if (sig.header && h[sig.header.name] !== undefined && sig.header.re.test(h[sig.header.name])) evidence.push(`header:${sig.header.name}`);
        if (sig.cookie && cookieNames.some((n) => sig.cookie.test(n))) evidence.push('cookie');
        if (evidence.length) {
            const tech = { name: sig.name, category: sig.category, evidence };
            const version = versionFor(sig.name, { metas, scripts, h });
            if (version) tech.version = version;
            found.push(tech);
        }
    }
    return found;
}

function versionFor(name, { metas, scripts, h }) {
    const gen = metas.generator || '';
    if (name === 'WordPress') return (gen.match(/WordPress\s+([\d.]+)/i) || [])[1];
    if (name === 'Drupal') return (gen.match(/Drupal\s+([\d.]+)/i) || [])[1];
    if (name === 'Joomla') return (gen.match(/Joomla!?\s*([\d.]+)/i) || [])[1];
    if (name === 'jQuery') {
        for (const s of scripts) {
            const m = s.match(/jquery[.-]?(\d+\.\d+(?:\.\d+)?)/i) || s.match(/jquery\/(\d+\.\d+(?:\.\d+)?)\//i);
            if (m) return m[1];
        }
    }
    if (name === 'PHP') return (h['x-powered-by']?.match(/PHP\/([\d.]+)/i) || [])[1];
    return undefined;
}

export function summarizeByCategory(techs) {
    const out = {};
    for (const t of techs) (out[t.category] ||= []).push(t.name);
    return out;
}

// Pull public business contact channels a site advertises in its own markup.
export function socialProfiles($) {
    const patterns = {
        facebook: /facebook\.com\/(?!sharer|share|dialog|plugins|tr\b)[^/?#"']+/i,
        instagram: /instagram\.com\/[^/?#"']+/i,
        linkedin: /linkedin\.com\/(company|in)\/[^/?#"']+/i,
        x: /(?:twitter|x)\.com\/(?!intent|share|home)[A-Za-z0-9_]{1,15}\b/i,
        youtube: /youtube\.com\/(@|c\/|channel\/|user\/)[^/?#"']+/i,
        tiktok: /tiktok\.com\/@[^/?#"']+/i,
        pinterest: /pinterest\.com\/[^/?#"']+/i,
    };
    const out = {};
    $('a[href]').each((_, el) => {
        const href = $(el).attr('href') || '';
        for (const [k, re] of Object.entries(patterns)) {
            if (!out[k] && re.test(href)) out[k] = href.split('?')[0];
        }
    });
    return out;
}

// Pure on-page SEO analysis. Takes a cheerio root ($) plus page facts and
// returns metrics and a list of issues. No network access, so it is easy to test.

export const LIMITS = {
    titleMin: 30,
    titleMax: 60,
    descriptionMin: 70,
    descriptionMax: 160,
    thinContentWords: 300,
    slowPageMs: 3000,
};

const SEVERITY = { error: 'error', warning: 'warning', notice: 'notice' };

function text($el) {
    return ($el.text() || '').replace(/\s+/g, ' ').trim();
}

export function analyzePage($, { url, statusCode, loadTimeMs, finalUrl }) {
    const issues = [];
    const add = (severity, code, message) => issues.push({ severity, code, message });

    const title = text($('head > title').first());
    const description = ($('meta[name="description"]').attr('content') || '').trim();
    const canonical = ($('link[rel="canonical"]').attr('href') || '').trim();
    const robots = ($('meta[name="robots"]').attr('content') || '').toLowerCase();
    const lang = ($('html').attr('lang') || '').trim();
    const viewport = $('meta[name="viewport"]').length > 0;
    const h1s = $('h1').map((_, el) => text($(el))).get();
    const h2Count = $('h2').length;
    const images = $('img');
    const imagesMissingAlt = images.filter((_, el) => {
        const alt = $(el).attr('alt');
        return alt === undefined;
    }).length;
    const ogTitle = $('meta[property="og:title"]').attr('content') || '';
    const ogImage = $('meta[property="og:image"]').attr('content') || '';

    const structuredDataTypes = [];
    $('script[type="application/ld+json"]').each((_, el) => {
        try {
            const data = JSON.parse($(el).contents().text());
            const items = Array.isArray(data) ? data : data['@graph'] || [data];
            for (const item of items) {
                const t = item && item['@type'];
                if (t) structuredDataTypes.push(...(Array.isArray(t) ? t : [t]));
            }
        } catch {
            add(SEVERITY.warning, 'invalid-json-ld', 'A JSON-LD structured data block could not be parsed.');
        }
    });

    const bodyClone = $('body').clone();
    bodyClone.find('script, style, noscript, svg').remove();
    const bodyText = text(bodyClone);
    const wordCount = bodyText ? bodyText.split(' ').length : 0;

    const pageHost = safeHost(finalUrl || url);
    let internalLinks = 0;
    let externalLinks = 0;
    let nofollowLinks = 0;
    $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        const abs = resolve(href, finalUrl || url);
        if (!abs) return;
        if (safeHost(abs) === pageHost) internalLinks += 1;
        else externalLinks += 1;
        if (($(el).attr('rel') || '').includes('nofollow')) nofollowLinks += 1;
    });

    if (statusCode >= 400) add(SEVERITY.error, 'http-error', `Page returned HTTP ${statusCode}.`);
    if (!title) add(SEVERITY.error, 'missing-title', 'Page has no <title>.');
    else if (title.length < LIMITS.titleMin) add(SEVERITY.warning, 'title-too-short', `Title is ${title.length} characters (aim for ${LIMITS.titleMin}-${LIMITS.titleMax}).`);
    else if (title.length > LIMITS.titleMax) add(SEVERITY.warning, 'title-too-long', `Title is ${title.length} characters and may be cut off in search results (aim for ${LIMITS.titleMin}-${LIMITS.titleMax}).`);
    if (!description) add(SEVERITY.warning, 'missing-meta-description', 'Page has no meta description.');
    else if (description.length < LIMITS.descriptionMin) add(SEVERITY.notice, 'meta-description-too-short', `Meta description is ${description.length} characters (aim for ${LIMITS.descriptionMin}-${LIMITS.descriptionMax}).`);
    else if (description.length > LIMITS.descriptionMax) add(SEVERITY.notice, 'meta-description-too-long', `Meta description is ${description.length} characters (aim for ${LIMITS.descriptionMin}-${LIMITS.descriptionMax}).`);
    if (h1s.length === 0) add(SEVERITY.warning, 'missing-h1', 'Page has no <h1> heading.');
    if (h1s.length > 1) add(SEVERITY.notice, 'multiple-h1', `Page has ${h1s.length} <h1> headings.`);
    if (!canonical) add(SEVERITY.notice, 'missing-canonical', 'Page has no canonical link.');
    if (robots.includes('noindex')) add(SEVERITY.warning, 'noindex', 'Page is marked noindex and will not appear in search results.');
    if (!lang) add(SEVERITY.notice, 'missing-lang', 'The <html> element has no lang attribute.');
    if (!viewport) add(SEVERITY.warning, 'missing-viewport', 'No viewport meta tag; the page may not be mobile-friendly.');
    if (imagesMissingAlt > 0) add(SEVERITY.warning, 'images-missing-alt', `${imagesMissingAlt} image(s) have no alt attribute.`);
    if (statusCode < 400 && wordCount < LIMITS.thinContentWords) add(SEVERITY.notice, 'thin-content', `Page has about ${wordCount} words of visible text.`);
    if (!ogTitle || !ogImage) add(SEVERITY.notice, 'missing-open-graph', 'Open Graph title or image is missing; social shares will look plain.');
    if (loadTimeMs && loadTimeMs > LIMITS.slowPageMs) add(SEVERITY.warning, 'slow-response', `Page took ${loadTimeMs} ms to load.`);
    if (url.startsWith('http://')) add(SEVERITY.warning, 'not-https', 'Page is served over plain HTTP.');

    if (statusCode >= 400) issues.splice(0, issues.length, ...issues.filter((i) => i.code === 'http-error'));

    return {
        url,
        finalUrl: finalUrl || url,
        statusCode,
        loadTimeMs: loadTimeMs ?? null,
        title,
        titleLength: title.length,
        metaDescription: description,
        metaDescriptionLength: description.length,
        h1: h1s,
        h2Count,
        canonical,
        robots,
        lang,
        wordCount,
        imageCount: images.length,
        imagesMissingAlt,
        internalLinks,
        externalLinks,
        nofollowLinks,
        structuredDataTypes: [...new Set(structuredDataTypes)],
        issueCount: issues.length,
        issues,
    };
}

export function findDuplicates(pages, field) {
    const map = new Map();
    for (const p of pages) {
        const v = p[field];
        if (!v) continue;
        if (!map.has(v)) map.set(v, []);
        map.get(v).push(p.url);
    }
    return [...map.entries()].filter(([, urls]) => urls.length > 1).map(([value, urls]) => ({ value, urls }));
}

export function scoreSite(pages, brokenLinks) {
    if (pages.length === 0) return 0;
    let penalty = 0;
    for (const p of pages) {
        for (const i of p.issues) penalty += i.severity === 'error' ? 5 : i.severity === 'warning' ? 2 : 0.5;
    }
    penalty += brokenLinks.length * 3;
    const perPage = penalty / pages.length;
    return Math.max(0, Math.round(100 - perPage * 4));
}

export function resolve(href, base) {
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript|data):/i.test(href)) return null;
    try {
        const u = new URL(href, base);
        if (!/^https?:$/.test(u.protocol)) return null;
        u.hash = '';
        return u.href;
    } catch {
        return null;
    }
}

export function safeHost(u) {
    try {
        return new URL(u).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

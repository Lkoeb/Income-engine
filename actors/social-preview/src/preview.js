// Read social sharing tags and say how a link will preview.
const meta = ($, sel) => ($(sel).attr('content') || '').trim();

export function readPreview($, url) {
    const abs = (u) => { if (!u) return ''; try { return new URL(u, url).href; } catch { return u; } };
    const og = {
        title: meta($, 'meta[property="og:title"]'),
        description: meta($, 'meta[property="og:description"]'),
        image: abs(meta($, 'meta[property="og:image"]') || meta($, 'meta[property="og:image:url"]')),
        imageWidth: Number(meta($, 'meta[property="og:image:width"]')) || null,
        imageHeight: Number(meta($, 'meta[property="og:image:height"]')) || null,
        imageAlt: meta($, 'meta[property="og:image:alt"]'),
        url: meta($, 'meta[property="og:url"]'),
        type: meta($, 'meta[property="og:type"]'),
        siteName: meta($, 'meta[property="og:site_name"]'),
    };
    const twitter = {
        card: meta($, 'meta[name="twitter:card"]'),
        title: meta($, 'meta[name="twitter:title"]'),
        description: meta($, 'meta[name="twitter:description"]'),
        image: abs(meta($, 'meta[name="twitter:image"]') || meta($, 'meta[name="twitter:image:src"]')),
        site: meta($, 'meta[name="twitter:site"]'),
    };
    const htmlTitle = ($('head > title').first().text() || '').replace(/\s+/g, ' ').trim();
    const htmlDescription = meta($, 'meta[name="description"]');

    // What platforms actually show, using their fallbacks.
    const shown = {
        title: og.title || twitter.title || htmlTitle,
        description: og.description || twitter.description || htmlDescription,
        image: og.image || twitter.image || '',
    };

    const issues = [];
    if (!og.title) issues.push('Missing og:title; platforms fall back to the page title.');
    if (!og.description) issues.push('Missing og:description.');
    if (!og.image) issues.push('Missing og:image: shared links show no picture on Facebook, LinkedIn, Slack and iMessage.');
    else if (!/^https:\/\//.test(og.image)) issues.push('og:image is not an https URL; some platforms will not load it.');
    if (og.image && og.imageWidth && og.imageHeight) {
        if (og.imageWidth < 600 || og.imageHeight < 315) issues.push(`og:image is ${og.imageWidth}x${og.imageHeight}; use at least 1200x630 for large previews.`);
    }
    if (!og.url) issues.push('Missing og:url.');
    if (!twitter.card) issues.push('Missing twitter:card; X shows a small preview or none.');
    if (shown.title.length > 70) issues.push(`Preview title is ${shown.title.length} characters and will be cut off (aim for 70 or fewer).`);
    if (shown.description.length > 200) issues.push(`Preview description is ${shown.description.length} characters and will be cut off.`);
    if (!shown.title) issues.push('No title at all for the preview.');

    return { url, shown, og, twitter, htmlTitle, htmlDescription, issueCount: issues.length, issues };
}

export async function checkImage(imageUrl, fetchFn = fetch) {
    if (!imageUrl || !/^https?:\/\//.test(imageUrl)) return { reachable: false };
    try {
        let res = await fetchFn(imageUrl, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15000) });
        if (res.status === 405 || res.status === 403) res = await fetchFn(imageUrl, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(15000) });
        const type = res.headers.get('content-type') || '';
        const size = Number(res.headers.get('content-length')) || null;
        return { reachable: res.ok, status: res.status, contentType: type, bytes: size, isImage: type.startsWith('image/') };
    } catch (e) {
        return { reachable: false, error: e.cause?.code || e.message };
    }
}

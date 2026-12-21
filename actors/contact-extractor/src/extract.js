// Pull public business contact details from a page.

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}/g;
const JUNK_EMAIL = /\.(png|jpe?g|gif|webp|svg|css|js)$|@(sentry|wixpress|example|domain|email|yourdomain|sentry-next)\.|^(no-?reply|donotreply)@|u003e|%/i;

const SOCIAL = {
    facebook: /facebook\.com\/(?!sharer|share|dialog|plugins|tr\b|groups\/?$)[^/?#"'\s]+/i,
    instagram: /instagram\.com\/(?!p\/|explore)[^/?#"'\s]+/i,
    linkedin: /linkedin\.com\/(company|in|school)\/[^/?#"'\s]+/i,
    x: /(?:twitter|x)\.com\/(?!intent|share|home|search)[A-Za-z0-9_]{1,15}\b/i,
    youtube: /youtube\.com\/(@|c\/|channel\/|user\/)[^/?#"'\s]+/i,
    tiktok: /tiktok\.com\/@[^/?#"'\s]+/i,
    pinterest: /pinterest\.[a-z.]+\/(?!pin\/)[^/?#"'\s]+/i,
    whatsapp: /(?:wa\.me|api\.whatsapp\.com\/send)\/?[^"'\s]*/i,
};

export function cleanEmail(e) {
    const v = e.trim().replace(/^mailto:/i, '').split('?')[0].toLowerCase();
    try {
        return decodeURIComponent(v);
    } catch {
        return v;
    }
}

export function extractContacts($, html) {
    const emails = new Set();
    $('a[href^="mailto:" i]').each((_, el) => {
        const e = cleanEmail($(el).attr('href'));
        if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e) && !JUNK_EMAIL.test(e)) emails.add(e);
    });
    const bodyHtml = $('body').html() || '';
    const text = bodyHtml.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&') + ' ' + (html.match(/"email"\s*:\s*"[^"]+"/g) || []).join(' ');
    for (const m of text.match(EMAIL_RE) || []) {
        const e = cleanEmail(m);
        if (!JUNK_EMAIL.test(e)) emails.add(e);
    }

    const phones = new Set();
    $('a[href^="tel:" i]').each((_, el) => {
        const p = String($(el).attr('href')).replace(/^tel:/i, '').replace(/[^\d+]/g, '');
        if (p.replace(/\D/g, '').length >= 7) phones.add(p);
    });
    for (const m of html.match(/"telephone"\s*:\s*"([^"]+)"/g) || []) {
        const p = m.replace(/.*:\s*"/, '').replace(/"$/, '').replace(/[^\d+]/g, '');
        if (p.replace(/\D/g, '').length >= 7) phones.add(p);
    }

    const socials = {};
    $('a[href]').each((_, el) => {
        const href = $(el).attr('href') || '';
        for (const [k, re] of Object.entries(SOCIAL)) {
            if (!socials[k] && re.test(href)) socials[k] = href.split('?')[0];
        }
    });

    return { emails: [...emails], phones: [...phones], socials };
}

// Links on the same host that usually hold contact details.
export function contactPageLinks($, baseUrl, limit = 4) {
    const host = new URL(baseUrl).hostname;
    const out = [];
    $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        const label = `${$(el).text()} ${href}`.toLowerCase();
        if (!/contact|about|impressum|imprint|team|support|kontakt|contacto|legal/.test(label)) return;
        try {
            const u = new URL(href, baseUrl);
            u.hash = '';
            if (u.hostname === host && !out.includes(u.href) && u.href !== baseUrl) out.push(u.href);
        } catch { /* ignore */ }
    });
    return out.slice(0, limit);
}

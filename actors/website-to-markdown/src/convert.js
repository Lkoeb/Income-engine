import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const NOISE = [
    'script', 'style', 'noscript', 'template', 'iframe', 'svg', 'canvas', 'form', 'button', 'input', 'select',
    'nav', 'header', 'footer', 'aside',
    '[role="navigation"]', '[role="banner"]', '[role="contentinfo"]', '[role="complementary"]', '[aria-hidden="true"]',
    '.cookie', '.cookies', '#cookie-banner', '.cookie-banner', '.newsletter', '.share', '.social-share', '.breadcrumbs', '.sidebar', '.advert', '.ads', '.ad',
];

function makeTurndown() {
    const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*' });
    td.use(gfm);
    td.remove(['script', 'style', 'noscript']);
    return td;
}

// Pick the element most likely to hold the main content.
export function pickMain($) {
    for (const sel of ['article', 'main', '[role="main"]', '#content', '.content', '#main', '.post', '.entry-content']) {
        const el = $(sel).first();
        if (el.length && el.text().replace(/\s+/g, ' ').trim().length > 200) return el;
    }
    return $('body');
}

export function toMarkdown($, url, { onlyMainContent = true, keepImages = true, keepLinks = true } = {}) {
    const title = ($('head > title').first().text() || $('h1').first().text() || '').replace(/\s+/g, ' ').trim();
    const description = ($('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content') || '').trim();
    const lang = ($('html').attr('lang') || '').trim() || null;

    // Absolute URLs so links and images work out of context.
    $('a[href]').each((_, el) => {
        try { $(el).attr('href', new URL($(el).attr('href'), url).href); } catch { /* keep */ }
    });
    $('img[src]').each((_, el) => {
        try { $(el).attr('src', new URL($(el).attr('src'), url).href); } catch { /* keep */ }
    });

    const root = onlyMainContent ? pickMain($).clone() : $('body').clone();
    if (onlyMainContent) root.find(NOISE.join(',')).remove();
    else root.find('script, style, noscript, template, svg, canvas').remove();
    if (!keepImages) root.find('img, picture, figure > img').remove();
    if (!keepLinks) root.find('a').each((_, el) => { $(el).replaceWith($(el).text()); });

    const html = $.html(root);
    let markdown = makeTurndown().turndown(html)
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]+\n/g, '\n')
        .trim();
    if (title && !markdown.startsWith('# ')) markdown = `# ${title}\n\n${markdown}`;
    const words = markdown.replace(/[#*_`>\-|[\]()!]/g, ' ').split(/\s+/).filter(Boolean).length;
    return {
        url,
        title,
        description,
        lang,
        markdown,
        wordCount: words,
        approxTokens: Math.ceil(markdown.length / 4),
    };
}

// Split long markdown on headings, then paragraphs, into chunks for embeddings.
export function chunk(markdown, maxChars = 4000) {
    if (!maxChars || markdown.length <= maxChars) return [markdown];
    const parts = markdown.split(/\n(?=#{1,3} )/);
    const out = [];
    let cur = '';
    const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
    for (const part of parts) {
        if ((cur + '\n' + part).length <= maxChars) { cur = cur ? `${cur}\n${part}` : part; continue; }
        push();
        if (part.length <= maxChars) { cur = part; continue; }
        for (const para of part.split(/\n\n/)) {
            if ((cur + '\n\n' + para).length > maxChars) push();
            if (para.length > maxChars) {
                for (let i = 0; i < para.length; i += maxChars) out.push(para.slice(i, i + maxChars));
            } else cur = cur ? `${cur}\n\n${para}` : para;
        }
    }
    push();
    return out;
}

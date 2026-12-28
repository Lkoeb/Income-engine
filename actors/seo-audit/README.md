# SEO Audit Tool: Website Crawler & Broken Link Checker

Crawl any website and get a clear SEO health report in minutes: an overall score, every broken link and where it appears, duplicate titles and descriptions, missing meta tags, heading problems, images without alt text, thin pages, slow pages and more.

## What you get

- **An HTML report** (key-value store, `REPORT`) you can open in a browser or send to a client.
- **A summary** (`SUMMARY`) with the score, issue counts, broken links and duplicates, ready for automations.
- **One dataset row per page** with title, meta description, H1s, word count, canonical, robots, language, structured data types, link counts, load time and a list of issues.

## Checks

| Check | Severity |
| --- | --- |
| HTTP errors and broken internal links (and external links, optional) | Error |
| Missing title, title too short or too long | Error / warning |
| Missing or badly sized meta description | Warning / notice |
| Missing or multiple H1 headings | Warning / notice |
| Images without alt text | Warning |
| No viewport tag (mobile friendliness) | Warning |
| Page marked noindex | Warning |
| Slow response (over 3 seconds) | Warning |
| Plain HTTP instead of HTTPS | Warning |
| Missing canonical, lang attribute, Open Graph tags | Notice |
| Thin content (under 300 words) | Notice |
| Invalid JSON-LD structured data | Warning |
| Duplicate titles and meta descriptions across pages | Site-wide |

## How to use

1. Enter your website URL (usually the home page).
2. Set the maximum number of pages.
3. Run it, then open `REPORT` in the run's key-value store.

Only pages on the same domain are crawled, and the crawler is gentle by default (5 pages at a time). Please only audit sites you own or have permission to audit.

## Pricing

You pay per page audited. The run stops cleanly when it reaches your spending limit and still writes the report for the pages it covered.

## Use with AI agents and automations

The `SUMMARY` record is plain JSON, so you can trigger the actor from Make, Zapier, n8n or an AI agent and act on the score or the broken link list.

## Related

- [SEO Audit Kit: checklist, scoring dashboard and client report template](https://lawsonkoe.gumroad.com/l/seo-audit-kit)
- [Bulk Redirect Checker](https://apify.com/lktools/bulk-redirect-checker)
- [Sitemap URL Extractor](https://apify.com/lktools/sitemap-url-extractor)

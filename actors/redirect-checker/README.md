# Bulk Redirect Checker and Chain Tracer

Paste thousands of URLs and see exactly where each one ends up. Every hop is recorded with its status code and timing, and each URL gets a plain list of problems.

## What it flags

- Redirect chains (more than one hop) that waste crawl budget and slow users down
- Redirect loops
- Temporary redirects (302, 307) where a permanent one (301, 308) is usually meant
- Downgrades from https to http
- Chains that end on an error page (404, 500)
- Final URLs that don't match the destination you expected

## Migration checks

Put the expected destination after a comma on each line (`old-url, new-url`). The result tells you whether each old URL lands on the right new page, ignoring a trailing slash.

## Output per URL

`statusChain` (for example `301 > 302 > 200`), `finalUrl`, `finalStatus`, `redirectCount`, `hops` with URL, status, location and time, `loop`, `issues`, `ok`, and `matchesExpected` when you gave a destination. A `SUMMARY` record counts clean URLs, URLs with issues, loops and errors.

## Pricing

You pay per URL traced.

## Tips

Pair it with the Sitemap URL Extractor to check every URL on a site, or feed it the old URL list from a migration spreadsheet.

## Related

- [Site Migration SEO Kit](https://lawsonkoe.gumroad.com/l/site-migration-seo-kit)
- [Sitemap URL Extractor](https://apify.com/lktools/sitemap-url-extractor)

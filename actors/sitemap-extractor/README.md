# Sitemap URL Extractor: Export All Website URLs

Get every URL a website lists in its sitemaps, in one clean table. Give it a domain and it finds the sitemaps for you through robots.txt and the usual locations (including WordPress), follows sitemap indexes, opens .gz files, removes duplicates and exports each URL with its lastmod date, change frequency, priority, images, videos and news data.

## Why it's useful

- **Feed other tools:** get the full page list of a site, then run SEO audits, PageSpeed checks or scrapers on it.
- **Content research:** see how many posts or products a competitor has and when they were last updated.
- **Migrations and audits:** compare the URLs in the sitemap with what is actually live.
- **Monitoring:** schedule it and spot new pages as they appear.

## Input

- Domains or direct sitemap URLs, one per line
- An optional regex filter, for example `/products/`
- Limits for total URLs and sitemap files

## Output

One row per URL with `website`, `url`, `lastmod`, `changefreq`, `priority`, `images`, `videos`, `news` and the `sitemap` it came from. The `SUMMARY` record lists the sitemaps found, those that failed and the URL count for each site.

## Pricing

You pay per URL exported. Set a filter or a maximum to control cost; the run stops cleanly at your spending limit.

## Related

- [Site Migration SEO Kit: URL mapping sheet, redirect generator and launch checklist](https://lawsonkoe.gumroad.com/l/site-migration-seo-kit)
- [Bulk Redirect Checker](https://apify.com/lktools/bulk-redirect-checker)
- [Bulk PageSpeed Checker](https://apify.com/lktools/bulk-pagespeed-checker)

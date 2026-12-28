# Bulk PageSpeed Insights: Lighthouse & Core Web Vitals Test

Test hundreds of pages with Google PageSpeed Insights in one run. For every URL you get the Lighthouse scores, lab timings, real-user Core Web Vitals from the Chrome UX Report when Google has them, and the biggest fixes ranked by time saved.

## What you get per URL

- **Scores:** performance, accessibility, best practices and SEO (0 to 100), plus a good / needs improvement / poor rating.
- **Lab metrics:** First Contentful Paint, Largest Contentful Paint, Total Blocking Time, Speed Index, Cumulative Layout Shift, Time to Interactive.
- **Real-user Core Web Vitals:** LCP, INP, CLS, FCP and TTFB at the 75th percentile with Google's rating, and the overall pass / fail assessment.
- **Top opportunities:** the five fixes with the largest estimated savings, such as unused JavaScript or render-blocking resources.

A `SUMMARY` record gives the average scores, the ten slowest pages and how many pass Core Web Vitals.

## Typical uses

- Agencies checking every page of a client site before and after a redesign
- SEO audits across a sitemap or a list of competitor pages
- Scheduled monitoring: run it weekly and alert when scores drop

## Input

Paste URLs one per line, choose mobile, desktop or both, and run. Duplicate URLs are removed. You can add your own Google API key for very large runs.

## Pricing

You pay per URL tested (each device counts as one test). Failed tests are not charged. The run stops cleanly at your spending limit.

## Notes

Results come from Google's PageSpeed Insights API, so scores match what you see on pagespeed.web.dev, including its normal run-to-run variation. Real-user data only exists for pages with enough Chrome traffic.

## Related

- [Core Web Vitals Fix Playbook: decision trees and fix recipes for LCP, INP and CLS](https://lawsonkoe.gumroad.com/l/core-web-vitals-playbook)
- [Website SEO Audit](https://apify.com/lktools/website-seo-audit)
- [Sitemap URL Extractor](https://apify.com/lktools/sitemap-url-extractor)

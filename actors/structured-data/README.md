# Schema Markup Validator: Bulk JSON-LD & Rich Results Checker

Check the structured data on hundreds of pages in one run. The actor pulls every schema.org item from JSON-LD and microdata, checks each one (including nested items such as offers, ratings and addresses) against the required and recommended properties Google documents for rich results, and tells you exactly what is missing.

## What you get

- **Per page:** types found, formats used, error and warning counts, each check with its path in the data, JSON-LD blocks that fail to parse, and optionally the raw extracted data.
- **Summary:** how many pages have structured data, which types appear most, every page with errors, and every page with no structured data at all.

## Types checked

Product, Offer, AggregateRating, Review, Article, NewsArticle, BlogPosting, Organization, LocalBusiness and its common subtypes (Restaurant, Dentist, Plumber, Hotel and more), BreadcrumbList, FAQPage, Question, Recipe, Event, JobPosting, VideoObject, HowTo, SoftwareApplication, Course, WebSite and Person. Other types are still extracted and listed.

## Typical uses

- Find product pages that lost their price or rating markup after a theme update
- Audit a client site before pitching rich results work
- Check local business pages for missing address, phone or opening hours
- Export competitors' structured data for research

## Pricing

You pay per page checked. The run stops cleanly at your spending limit.

## Notes

This is a fast static check of the page HTML. Markup added later by JavaScript will not be seen, and passing these checks does not guarantee Google will show a rich result.

## Related

- [Schema Markup Starter Kit: 17 copy-paste JSON-LD templates](https://lawsonkoe.gumroad.com/l/schema-starter-kit)
- [Website SEO Audit](https://apify.com/lktools/website-seo-audit)

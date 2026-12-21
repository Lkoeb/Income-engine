---
title: "Schema Markup Starter Kit"
subtitle: "17 copy-paste JSON-LD templates and how to ship them without errors"
version: "Version 1.0 · December 2026"
---

# What is in this kit

- **`json-ld/`**: 17 ready-to-edit JSON-LD templates, each as a `.json` file (for tools and tag managers) and a `.html` file (already wrapped in a `<script>` tag to paste into a page).
- **`Schema-Planner.xlsx`**: which schema to use on which page type, a tracker for rolling it out across your templates, and the list of retired rich result types.
- **This guide**: how to fill in, place, test and maintain the markup.

Every placeholder is written in `UPPER_SNAKE_CASE` or uses `example.com`, so you can search for them and be sure nothing was missed. All templates are valid JSON as shipped.

# Five rules that prevent most problems

1. **Mark up only what is visible on the page.** Prices, ratings, FAQs and dates in your markup must match what users can see. Markup for invisible content breaks Google's guidelines and can lead to a manual action.
2. **Use real data.** Never add ratings or reviews that do not exist, and do not mark up reviews of your own business on your own site (Google does not show stars for those self-serving reviews).
3. **Pick the most specific type.** `Dentist` beats `LocalBusiness`; `BlogPosting` beats `CreativeWork`.
4. **Link entities with `@id`.** Give your Organization a stable `@id` (for example `https://www.example.com/#organization`) and reference it as publisher, seller or provider elsewhere. The templates already do this.
5. **Rich results are never guaranteed.** Valid markup makes a page *eligible*. Google decides whether to show the rich result.

# Which templates matter in 2026

Google has retired many rich result types since 2023. These templates focus on types that still produce something in Google Search or still matter for entity understanding.

| # | Template | Rich result / benefit |
|---|---|---|
| 01 | Organization | Logo and organization details |
| 02 | WebSite | Site name in results |
| 03 | LocalBusiness | Local business details (with Google Business Profile) |
| 04 | BreadcrumbList | Breadcrumb trail |
| 05 | Article / BlogPosting | Article display, Top stories, Discover |
| 06 | Product | Price, availability, ratings, shipping, returns |
| 07 | ProductGroup | Variant-aware merchant listings |
| 08 | Service | Context only (no visual rich result) |
| 09 | Event | Event listings |
| 10 | Recipe | Recipe rich results |
| 11 | VideoObject | Video results and key moments |
| 12 | JobPosting | Google for Jobs |
| 13 | SoftwareApplication | App rich result (needs a rating) |
| 14 | ProfilePage + Person | Author and creator signals |
| 15 | Review | Review stars for reviews of other things |
| 16 | FAQPage | Rich result limited to government and health sites |
| 17 | @graph example | Combining types in one block |

**Retired or restricted** (do not rely on these for rich results): HowTo (removed 2023), FAQ (limited 2023), Sitelinks search box (removed 2024), Book Actions, Course Info, ClaimReview, Estimated Salary, Learning Video, Special Announcement and Vehicle Listing (announced June 2025), plus Practice Problem, Dataset in main Search and several others (announced November 2025). The full table is in the planner's *Retired types* sheet. Always check Google's Search Gallery for the current list before a big rollout.

# How to fill in a template

1. Open the `.json` file for the page type.
2. Replace every `UPPER_SNAKE_CASE` value and every `example.com` URL with real values.
3. Delete optional properties you cannot fill honestly (for example `aggregateRating` if you have no reviews). An empty or fake value is worse than none.
4. Keep date formats as shown: ISO 8601 (`2026-01-15` or `2026-01-15T08:00:00+00:00`), durations like `PT1H30M`.
5. Keep URLs absolute (`https://...`), not relative.
6. Validate (Section 5) before publishing.

# Where to put the markup

## Hard-coded in the page template (best)

Paste the `.html` version into the `<head>` or `<body>` of the template and replace placeholders with your template variables. Server-rendered markup is the most reliable.

```html
<script type="application/ld+json">
{ "@context": "https://schema.org", "@type": "BlogPosting", "headline": "{{ post.title }}" }
</script>
```

## WordPress

SEO plugins (Yoast, Rank Math, SEOPress and others) already output Organization, WebSite, Article and BreadcrumbList. **Check what your plugin outputs before adding templates**, so you do not create duplicates. Use these templates for types your plugin does not cover (Event, JobPosting, Service, Recipe if no recipe plugin) via the plugin's custom schema feature or a small code snippet in the theme.

## Shopify

Most themes output Product and Organization markup already, often incompletely (missing shipping, returns, GTIN or brand). Edit the theme's product template (search for `application/ld+json`) and use template 06 or 07 as the reference for the missing properties, using Liquid variables like `{{ product.title }}` and `{{ variant.price | money_without_currency }}`.

## Google Tag Manager

JSON-LD injected through GTM works for Google, which renders JavaScript, but it is processed later and is less reliable than markup in the HTML. Use it only when you cannot edit templates.

# Test before and after publishing

1. **Rich Results Test** (search.google.com/test/rich-results): shows which Google rich results the page is eligible for and any errors.
2. **Schema Markup Validator** (validator.schema.org): checks general schema.org validity, including types Google ignores.
3. **Search Console > Enhancements**: after Google recrawls, each rich result type gets its own report with errors and warnings across the site.
4. **At scale**: to check hundreds of URLs at once, the *Schema Markup Extractor and Rich Results Validator* on Apify (lktools/structured-data-validator) lists the types and errors per page so you can paste the results into the planner's Rollout sheet.

**Errors** stop a rich result. **Warnings** mean optional properties are missing; fill them when you have the data.

# Common errors and fixes

| Error | Fix |
|---|---|
| Missing field "price" or "priceCurrency" | Add both to every Offer; price as a number without currency symbols |
| Invalid value in field "availability" | Use a full URL such as `https://schema.org/InStock` |
| Missing field "image" | Add at least one absolute image URL that is crawlable |
| Either "offers", "review", or "aggregateRating" should be specified | Product needs at least one of these to be eligible |
| Invalid date format | Use ISO 8601: `2026-03-14T19:00:00-05:00` |
| Duplicate entities (two Organizations, two Products) | Remove one source, usually a plugin or theme duplicate |
| Parsing error: missing ',' or '}' | A trailing comma or smart quote; paste into a JSON validator |
| Review has multiple aggregate ratings | Keep one aggregateRating per item |

# Maintenance checklist

- Re-validate templates after theme, plugin or CMS updates.
- Keep prices and availability in markup in sync with the page (generate them from the same data, never by hand).
- Set `eventStatus` when events are cancelled or rescheduled; remove expired JobPostings.
- Review Search Console enhancement reports monthly.
- Re-check Google's Search Gallery twice a year for newly retired or added types.

*Templates follow schema.org vocabulary and Google's structured data documentation as of December 2026. Google changes its supported features from time to time; this kit lists the known retirements up to that date.*

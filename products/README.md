# SEO template packs (Gumroad)

Paid digital products that complement the five LK Tools SEO actors on the Apify Store. Each pack mentions the matching actor where it genuinely helps, and says plainly that any equivalent tool works.

| Pack | Price | Contents | Matching Apify actor |
|---|---|---|---|
| [SEO Audit Kit](seo-audit-kit/) | $29 | 78-check workbook with scoring dashboard and priority matrix, client report template (.docx), 7-page guide | website-seo-audit, tech-stack |
| [Core Web Vitals Fix Playbook](core-web-vitals-playbook/) | $19 | 14-page playbook (decision trees, 17 fix recipes, platform notes), CWV tracker (.xlsx) | bulk-pagespeed-checker |
| [Schema Markup Starter Kit](schema-starter-kit/) | $19 | 17 JSON-LD templates (.json + .html), schema planner (.xlsx), 10-page guide | structured-data-validator |
| [Site Migration SEO Kit](site-migration-kit/) | $29 | URL mapping workbook with live flags and rule generator, `validate_redirects.py` (tested), 46-step checklist, 9-page guide | sitemap-url-extractor |
| [Complete bundle](seo-template-bundle/) | $59 | All four zips ($96 separately) | |

Listing copy (names, prices, HTML descriptions, tags, file paths) is in [`listings.json`](listings.json).

## Layout

- `<pack>/src/`: hand-written sources (guide markdown, report template, script).
- `<pack>/dist/`: what gets uploaded: the product zip, `cover.png` (1280x720), `thumbnail.png` (600x600) and `guide-preview.pdf`.
- `_build/`: content data (checklists, JSON-LD templates) and the build.

## Rebuild

Needs Python 3 with `openpyxl` and `python-docx`, `pandoc`, and Node with Playwright + Chromium.

```bash
python3 products/_build/build.py
python3 -m unittest discover -s products/site-migration-kit/src   # redirect script tests
```

Zips are built with fixed timestamps, so a rebuild with no content change produces identical archives.

## Publishing

Gumroad's API (token saved as a network secret for api.gumroad.com) can create unpublished products with `POST /v2/products` (name + price in cents). Product files and covers are uploaded in the Gumroad dashboard. Nothing is published without Lawson's approval.

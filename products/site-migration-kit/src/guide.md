---
title: "Site Migration SEO Kit"
subtitle: "Map every URL, generate redirects and keep your traffic through a redesign, replatform or domain move"
version: "Version 1.0 · December 2026"
---

# What is in this kit

- **`Migration-URL-Mapping.xlsx`**: the core of the kit.
  - *URL Mapping*: one row per old URL with traffic, backlinks, priority, new URL and redirect type. Built-in formulas flag chains, self-redirects, duplicates and missing targets as you type.
  - *Redirect Rules*: ready-made redirect lines for Apache (.htaccess), Nginx and Netlify / Cloudflare Pages `_redirects`, generated from your mapping.
  - *Checklist*: 46 tasks across five phases, from planning to week 12.
  - *Monitoring*: a weekly log of clicks, indexed pages and 404s against your baseline.
- **`validate_redirects.py`**: a small script (Python 3, no installs needed) that checks a mapping CSV for chains, loops and duplicates, flattens chains, and writes redirect files for Apache, Nginx, Netlify/Cloudflare and a plain CSV for platform importers (Shopify, WordPress redirect plugins).
- **This guide**.

# Why migrations lose traffic

Most traffic losses after a migration come from a handful of avoidable mistakes:

1. Old URLs not redirected, or all redirected to the home page.
2. Redirect chains and loops.
3. The staging `robots.txt` (`Disallow: /`) or a `noindex` going live.
4. Titles, content or internal links lost in the new templates.
5. Canonicals pointing at the staging host or the old domain.
6. Tracking not installed, so nobody notices for weeks.

The checklist covers all of these. The mapping sheet handles the first two.

# Step 1: Build the old URL inventory

Combine every source, because each one misses URLs the others find:

- A **crawl** of the current site.
- Every URL in the **XML sitemaps**. The *Sitemap URL Extractor* on Apify (lktools/sitemap-url-extractor) pulls every URL from a sitemap index into one list.
- **Search Console**: Performance > Pages, last 16 months (export before Search Console's 16-month window loses it).
- **Analytics**: landing pages with organic sessions.
- **Backlinks**: top linked pages from Search Console > Links or a backlink tool.

Paste them into *URL Mapping* column A, remove duplicates (Data > Remove duplicates), and fill in clicks and linking domains where you have them. The **Priority** column fills itself: *Critical* for pages with real traffic or links, *Standard* for the rest. Map Critical pages by hand first.

# Step 2: Map old to new

For each old URL, fill **New URL** with the most relevant equivalent page:

- Same page, new address: redirect 1:1.
- Merged pages: redirect all old pages to the merged page.
- Retired page with a close equivalent (a parent category, a newer version): redirect there.
- Retired page with no equivalent and no value: leave New URL empty and set Redirect type to **410** (or let it 404).
- **Do not** redirect everything to the home page. Google treats mass home page redirects as soft 404s, so the value is lost anyway.

Use **paths** (`/blog/post-name/`) in both columns for same-domain moves. For domain moves, put the full new URL (`https://newdomain.com/blog/post-name/`) in New URL.

# Step 3: Fix the flags

The **Check** column updates live:

| Flag | Meaning | Fix |
|---|---|---|
| CHAIN | The New URL is itself an Old URL in the sheet, so it would redirect again | Point straight to the final destination (the script can do this automatically) |
| SELF | Old and New are the same | Remove the row or correct the target |
| DUPLICATE | The same Old URL appears twice | Keep one row |
| NO TARGET | A 301/308 with an empty New URL | Add a destination or change type to 410 |
| OK | Nothing found | Nothing to do |

The script also detects **loops** (A to B to A), which a spreadsheet formula cannot reliably catch.

# Step 4: Generate the redirect rules

**Option A: the spreadsheet.** The *Redirect Rules* sheet already has one line per row for each server type. Copy the column for your server and give it to your developer.

**Option B: the script** (recommended for more than a few hundred URLs):

1. In the mapping sheet, *File > Save As / Download* the *URL Mapping* sheet as CSV (the script reads the `Old URL`, `New URL` and `Redirect type` columns by name).
2. Run:

```bash
python3 validate_redirects.py mapping.csv --out redirects/
```

3. It prints a report of problems and writes:
   - `redirects/apache.htaccess`
   - `redirects/nginx.conf`
   - `redirects/_redirects` (Netlify, Cloudflare Pages)
   - `redirects/redirects.csv` (for Shopify's redirect import, WordPress plugins like Redirection, or other platform importers)
   - `redirects/report.txt`

Chains are flattened automatically so every rule points straight to the final URL. Use `--no-flatten` to only report them.

**Platform notes**

- **Shopify**: Online Store > Navigation > URL Redirects > Import accepts a CSV with *Redirect from* and *Redirect to*. Use `redirects.csv`.
- **WordPress**: the *Redirection* plugin imports CSV; or use server rules for speed.
- **Nginx**: include `nginx.conf` inside your `server {}` block. Exact-match `location =` rules are fast even with thousands of lines; for very large sets a `map` is better (see the comment in the file).
- **Apache**: paste into `.htaccess` above other rewrite rules. Needs `mod_alias` (enabled almost everywhere).

# Step 5: Test, launch and monitor

- Before launch, run every old URL against staging with a status checker: each must return one 301/308 hop to a 200 page.
- On launch day follow the *Checklist* sheet's phase 3 line by line.
- After launch, log the numbers weekly in *Monitoring*. A dip in the first 2 to 4 weeks is common; a page that has not recovered by week 6 to 8 usually has a mapping or content problem, and the mapping sheet tells you which old URL to compare.

Keep redirects in place for at least a year, and ideally for good. Links to old URLs keep arriving long after the migration.

*Reflects Google's site move documentation and common practice as of December 2026.*

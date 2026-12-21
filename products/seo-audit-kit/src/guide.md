---
title: "SEO Audit Kit"
subtitle: "Run a complete technical and on-page SEO audit and deliver a client-ready report"
version: "Version 1.0 · December 2026"
---

# What is in this kit

- **`SEO-Audit-Checklist.xlsx`**: 78 checks across 12 areas, each with why it matters, how to test it, which tool to use, a priority and an effort estimate. Set a status per check and the *Dashboard* sheet scores the site automatically by area. A *Priority Matrix* sheet turns failed checks into a fix plan.
- **`SEO-Audit-Report-Template.docx`**: a client report template (opens in Word, Google Docs, Pages or LibreOffice) with executive summary, scorecard, top priorities, findings by area and a 30/60/90-day roadmap.
- **This guide**: how to run the audit in about half a day for a small site.

# Before you start

You need:

- Access to the site's **Google Search Console** (ask the client to add you as a user). Most checks lean on it, and it is free.
- A **crawler**. Any desktop crawler works. Our *Website SEO Audit and Broken Link Checker* on Apify (lktools/website-seo-audit) crawls a site in the cloud and returns broken links, duplicate titles, missing tags and a ready HTML report, paid per page.
- **PageSpeed Insights** (free) or a bulk checker for many URLs.
- Permission. Only crawl sites you own or have permission to audit.

# The audit in seven steps

## 1. Set up the workbook (5 minutes)

Open the checklist, go to *Dashboard* and type the site name, the audit date and your name. Every check starts as *Not checked*.

## 2. Collect the data (30 to 60 minutes, mostly waiting)

- Run the crawler on the whole site (or the first few thousand pages for big sites).
- Export Search Console: *Pages* (indexing), *Performance* (last 3 months vs. previous 3 months, by page and by query), *Core Web Vitals*, *Enhancements*, *Links*.
- Run PageSpeed on one URL per main template (home, category, product or service, blog post).

## 3. Work through the checklist (2 to 3 hours)

Go area by area. For each check set the **Status**:

- **Pass**: no problem.
- **Fail**: a problem worth fixing. Write the evidence in *Notes* (number of pages, example URL).
- **N/A**: does not apply (for example hreflang on a single-language site).

N/A checks are left out of the score.

## 4. Read the dashboard

The *Dashboard* shows a score per area (passes divided by checked items) and an overall score, weighted so that High priority checks count three times and Medium twice. It also counts open High priority failures, the number your client will care about most.

## 5. Build the fix plan

On the *Priority Matrix* sheet, failed checks are listed with their priority and effort. Sort them into:

- **Quick wins**: High priority, small effort. Do first.
- **Big projects**: High priority, larger effort. Plan and schedule.
- **Fill-ins**: lower priority, small effort. Batch them.
- **Later**: lower priority, larger effort. Revisit next quarter.

## 6. Write the report (1 hour)

Open the report template and replace everything in `[square brackets]`. Tips:

- Lead with the **three to five changes that will matter most**, in plain language, not with the full list.
- Every finding gets: what is wrong, why it matters (in traffic or revenue terms where you can), how to fix it, and who should do it.
- Put raw data (crawl exports, URL lists) in an appendix or a separate spreadsheet.

## 7. Re-audit

Duplicate the workbook after fixes go live and re-run the failed checks in 4 to 8 weeks. The before and after scores make a strong case study.

# Tips for agencies and freelancers

- Price the audit by site size and depth, and include a follow-up call. The report template has a *Next steps* section built for proposing implementation work.
- Keep a copy of the workbook per client; the *Notes* column becomes your history.
- Be careful with promises: an audit finds problems, but rankings depend on competition and content too.

*The checks reflect Google's documentation and common practice as of December 2026.*

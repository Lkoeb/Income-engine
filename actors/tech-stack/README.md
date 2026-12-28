# Tech Stack Detector: Website CMS, Analytics & Ad Pixels

Paste a list of websites and find out what each one is built with: CMS, ecommerce platform, analytics, advertising pixels, live chat, email marketing, payment providers, JavaScript frameworks, CDN and hosting. Each result shows the evidence it matched, and versions where the site reveals them.

## Why people use it

- **Lead generation:** find every Shopify store without a Meta Pixel, or WordPress sites with no analytics, and pitch the fix.
- **Competitor research:** see which tools your competitors pay for.
- **Agency prospecting:** spot outdated stacks (old jQuery, Universal Analytics) that need work.
- **Market sizing:** count how many sites in a list use a given platform.

## What it detects

Nearly 90 technologies across CMS and site builders (WordPress, Shopify, Wix, Squarespace, Webflow, Framer, Drupal and more), analytics (GA4, Google Tag Manager, Hotjar, Clarity, Plausible, Mixpanel), ad pixels (Meta, Google Ads, TikTok, LinkedIn, Pinterest, X, Microsoft), marketing and chat (HubSpot, Klaviyo, Mailchimp, Intercom, Zendesk, Tidio), payments (Stripe, PayPal), frameworks (Next.js, Nuxt, React, Vue, Angular, Astro), and hosting and CDN (Cloudflare, Vercel, Netlify, CloudFront, WP Engine).

Optionally it also lists the company's own social media pages that the site links to.

## Output

One row per website: the technologies with category, evidence and version, a by-category summary, a comma-separated list for spreadsheets, and social profiles. Sites that fail to load are listed with the error and are not charged.

## Pricing

You pay per website analyzed. Failed sites are free, and the run stops cleanly at your spending limit.

## Notes

Detection reads the home page HTML and response headers only, so tools loaded later by JavaScript or used only on inner pages may not appear. Please use the results in line with privacy and anti-spam laws.

## Related

- [Website Contact Details Extractor](https://apify.com/lktools/website-contact-extractor)
- [Email Security Checker](https://apify.com/lktools/email-dns-security-checker)

---
title: "Core Web Vitals Fix Playbook"
subtitle: "Diagnose and fix LCP, INP and CLS, template by template"
version: "Version 1.0 · December 2026"
---

# How to use this playbook

This playbook is a working manual, not a theory book. Use it in four steps:

1. **Measure** the right data (field data first, lab data second). Section 2.
2. **Group** failing URLs by template and pick the metric that fails worst. The tracker spreadsheet does the grouping and status for you.
3. **Diagnose** with the decision trees for LCP (Section 3), INP (Section 4) or CLS (Section 5).
4. **Fix and verify** with the recipes, then log the before and after numbers in the tracker's Fix Log.

Platform notes for WordPress, Shopify and React/Next.js are in Section 6. A one-page cheat sheet is at the end.

## The three metrics and their thresholds

| Metric | What it measures | Good | Needs improvement | Poor |
|---|---|---|---|---|
| **LCP** Largest Contentful Paint | Loading: when the biggest image or text block in the viewport appears | ≤ 2.5 s | 2.5 to 4.0 s | > 4.0 s |
| **INP** Interaction to Next Paint | Responsiveness: delay from a tap, click or key press to the next frame | ≤ 200 ms | 200 to 500 ms | > 500 ms |
| **CLS** Cumulative Layout Shift | Visual stability: how much content jumps around | ≤ 0.1 | 0.1 to 0.25 | > 0.25 |

Google assesses each metric at the **75th percentile** of real Chrome visits over the previous 28 days, separately for mobile and desktop. A URL (or group of URLs) passes Core Web Vitals only when all three metrics are good. INP replaced First Input Delay (FID) in March 2024; if a guide still talks about FID, it is out of date.

**Honest expectations.** Core Web Vitals are a real but modest ranking signal: great content on a slow page usually still beats thin content on a fast page. The bigger payoff is usually conversions, because faster, steadier pages keep more visitors. Fix them because they help users and revenue, and treat rankings as a bonus.

# Measure the right data

## Field data versus lab data

- **Field data** (also called real user data or CrUX) comes from real Chrome users. This is what Google uses. Sources: Search Console's Core Web Vitals report, PageSpeed Insights (the top section, "Discover what your real users are experiencing"), and the CrUX dashboard or API.
- **Lab data** comes from a single simulated load (Lighthouse). It is great for debugging because it is repeatable and shows the cause, but it is **not** what Google uses. Lab tests do not measure INP at all (they show Total Blocking Time as a proxy).

**Rule:** decide *what* to fix from field data, and use lab data to find *why*.

When a URL has too little traffic for its own field data, PageSpeed Insights falls back to origin-level data (the whole site). Search Console groups similar URLs together, which is a good hint at which template is responsible.

## Step-by-step measurement routine

1. Open Search Console > Experience > Core Web Vitals. Note the failing groups on **mobile** first (mobile traffic and mobile thresholds are usually the hard part).
2. For each failing group, open the example URLs and note the template (product page, blog post, category, home).
3. Run 3 to 5 URLs per template through PageSpeed Insights. For many URLs at once, use a bulk checker such as the **Bulk PageSpeed and Core Web Vitals Checker** on Apify (lktools/bulk-pagespeed-checker), export to CSV and paste into the tracker's *URLs* sheet.
4. In the tracker, the *Templates* sheet shows the worst metric per template. Start with the template that has the most traffic and the worst status.

## Getting real INP data

INP needs real interactions. Besides CrUX, you can collect it yourself with the open-source `web-vitals` JavaScript library, which also reports *attribution*: which element was interacted with and which script was busy. A minimal setup:

```html
<script type="module">
  import {onINP, onLCP, onCLS} from 'https://unpkg.com/web-vitals@4/dist/web-vitals.attribution.js?module';
  function send(metric) {
    navigator.sendBeacon('/vitals', JSON.stringify({
      name: metric.name, value: metric.value, rating: metric.rating,
      target: metric.attribution && (metric.attribution.interactionTarget || metric.attribution.element || metric.attribution.largestShiftTarget),
      url: location.pathname
    }));
  }
  onINP(send); onLCP(send); onCLS(send);
</script>
```

Send it to any endpoint you control, or replace `send` with a Google Analytics 4 event. Self-host the library in production rather than loading it from a CDN.

# Fixing LCP (loading)

## Find the LCP element first

In PageSpeed Insights or Chrome DevTools (Performance panel), find the **LCP element**. It is usually the hero image, a large heading or a background image. Everything below depends on what that element is.

## Break LCP into its four parts

Chrome DevTools and PageSpeed now break LCP into subparts. Each subpart has a different fix:

| Subpart | What it is | Healthy share | If it is too large, look at |
|---|---|---|---|
| Time to First Byte (TTFB) | Server response | ~40% | Hosting, caching, CDN, redirects |
| Resource load delay | Time between TTFB and the browser starting to fetch the LCP image | < 10% | Image not discoverable in HTML, lazy-loading, low priority |
| Resource load duration | Download time of the LCP image | ~40% | Image size, format, CDN |
| Element render delay | Time from download finished to painted | < 10% | Render-blocking CSS/JS, client-side rendering, fonts |

## LCP decision tree

1. **Is TTFB over ~0.8 s?** Go to recipe L1 (server and caching).
2. **Is the LCP element an image?**
   - Is it `loading="lazy"`? Remove it (recipe L2).
   - Is it a CSS background image or injected by JavaScript? Make it discoverable (recipe L3).
   - Is it larger than about 150 to 200 KB on mobile? Compress and resize (recipe L4).
3. **Is the LCP element text?** Check web fonts (recipe L5) and render-blocking resources (recipe L6).
4. **Is the page rendered client-side (React, Vue, etc.)?** See recipe L7.

## LCP recipes

**L1. Cut server response time**

- Turn on full-page caching (a caching plugin on WordPress, edge caching on a CDN).
- Serve HTML from a CDN close to users where your platform allows it.
- Remove redirect hops in front of the page (http to https to www to final adds a full round trip each).
- Check for slow database queries or heavy plugins on uncached pages (cart, account and search are often uncached by design).

**L2. Never lazy-load the LCP image, and prioritise it**

```html
<!-- Before -->
<img src="/hero.jpg" loading="lazy" alt="...">

<!-- After -->
<img src="/hero.jpg" fetchpriority="high" width="1200" height="600" alt="...">
```

Lazy-load images *below* the fold only. Many themes lazy-load every image by default; exclude the first one or two.

**L3. Make the LCP image discoverable**

If the hero is a CSS background or set by JavaScript, the browser finds it late. Either switch to a normal `<img>`, or preload it:

```html
<link rel="preload" as="image" href="/hero-1200.webp"
      imagesrcset="/hero-600.webp 600w, /hero-1200.webp 1200w"
      imagesizes="100vw" fetchpriority="high">
```

**L4. Make the image smaller**

- Use AVIF or WebP with a JPEG fallback through `<picture>`, or let your image CDN negotiate format.
- Serve responsive sizes with `srcset` and `sizes` so phones do not download desktop images.
- Aim for a mobile hero under about 100 to 150 KB.

```html
<picture>
  <source type="image/avif" srcset="/hero-600.avif 600w, /hero-1200.avif 1200w" sizes="100vw">
  <source type="image/webp" srcset="/hero-600.webp 600w, /hero-1200.webp 1200w" sizes="100vw">
  <img src="/hero-1200.jpg" width="1200" height="600" fetchpriority="high" alt="...">
</picture>
```

**L5. Fonts that do not hide text**

- Use `font-display: swap` (or `optional` for minimal shift) in `@font-face`.
- Preload only the one or two font files used above the fold.
- Self-host fonts rather than chaining through a third-party CSS file.

```html
<link rel="preload" href="/fonts/inter-var.woff2" as="font" type="font/woff2" crossorigin>
```

**L6. Reduce render-blocking CSS and JS**

- Add `defer` to scripts that do not need to run before first paint.
- Inline the small amount of CSS needed for above-the-fold content and load the rest normally; remove unused CSS from page builders where possible.
- Move A/B testing and personalisation scripts off the critical path or replace client-side flicker tools with server-side tests.

**L7. Client-side rendering**

If the HTML arrives nearly empty and JavaScript builds the page, LCP waits for the JavaScript. Use server-side rendering or static generation for landing pages (Next.js, Nuxt, Astro and similar support it), or at least render the hero in HTML.

# Fixing INP (responsiveness)

INP measures the slowest typical interaction on a page (taps, clicks, key presses; not scrolling or hover). Each interaction has three phases:

1. **Input delay**: the main thread is busy with something else when the user taps.
2. **Processing time**: your event handlers run.
3. **Presentation delay**: the browser recalculates layout and paints the next frame.

## INP decision tree

1. **Which interactions are slow?** Use field attribution (web-vitals library, or a RUM tool) to find the element. Common culprits: menu toggles, add-to-cart, filters, accordions, cookie banners, search inputs.
2. **Reproduce in DevTools**: Performance panel, enable CPU throttling (4x or 6x), record while clicking the element. Look for long tasks (red corners) around the interaction.
3. **Big input delay?** Something else is hogging the main thread: third-party scripts, hydration, timers. Recipes N1 and N4.
4. **Big processing time?** Your handlers do too much at once. Recipes N2 and N3.
5. **Big presentation delay?** The DOM is huge or the update re-renders too much. Recipe N5.

## INP recipes

**N1. Audit third-party scripts**

List every third party (chat widgets, heatmaps, A/B testing, ad scripts, multiple analytics tags). Remove what nobody uses. Delay the rest until after load or until first interaction. On many small business sites this single step fixes INP.

**N2. Yield to the main thread**

Break long handlers so the browser can paint feedback first:

```js
button.addEventListener('click', async () => {
  showSpinner();                 // visual feedback first
  await yieldToMain();           // let the browser paint
  doExpensiveWork();             // then the heavy part
});

function yieldToMain() {
  if ('scheduler' in window && 'yield' in scheduler) return scheduler.yield();
  return new Promise(resolve => setTimeout(resolve, 0));
}
```

**N3. Do less work per interaction**

- Debounce search-as-you-type inputs (about 150 to 300 ms).
- Avoid reading layout (offsetHeight, getBoundingClientRect) right after writing styles in a loop; that forces repeated layout.
- Move heavy computation to a Web Worker.
- In React, avoid re-rendering the whole page for a small state change: split state, memoise, and use `startTransition` for non-urgent updates.

**N4. Reduce startup JavaScript**

Hydration and big bundles keep the main thread busy during the first seconds, exactly when users start tapping. Code-split by route, drop unused libraries, and load widgets only when they come into view.

**N5. Keep the DOM lean**

Very large pages (many thousands of elements, mega menus fully rendered, long product grids) make every update expensive. Paginate or virtualise long lists, and use `content-visibility: auto` for off-screen sections.

# Fixing CLS (visual stability)

## CLS decision tree

1. **Find what moves.** In DevTools, Performance panel, look for "Layout shift" entries, or enable *Rendering > Layout shift regions*. PageSpeed lists "Avoid large layout shifts" with the elements.
2. **Images or videos without dimensions?** Recipe C1.
3. **Ads, embeds or banners inserted above content?** Recipe C2.
4. **Web fonts swapping and reflowing text?** Recipe C3.
5. **Animations moving layout?** Recipe C4.
6. **Shift only after scrolling or on back/forward navigation?** Recipe C5.

## CLS recipes

**C1. Always reserve space for media**

```html
<img src="/photo.jpg" width="800" height="600" alt="...">
```

With width and height attributes, the browser reserves the right aspect ratio before the image loads, even when CSS makes the image responsive (`max-width:100%; height:auto`). For embeds and iframes, use `aspect-ratio`:

```css
.video-embed { aspect-ratio: 16 / 9; width: 100%; }
```

**C2. Reserve slots for dynamic content**

Give ad slots, cookie banners, promo bars and "related products" widgets a fixed `min-height`, or place them where they push nothing (overlay the bottom of the screen rather than inserting at the top).

```css
.ad-slot-top { min-height: 250px; }
```

**C3. Tame font swaps**

Use `font-display: optional` for body text, or match fallback metrics with `size-adjust`, `ascent-override` and `descent-override` so the swap barely changes layout.

**C4. Animate with transform, not layout properties**

Animate `transform` and `opacity` instead of `top`, `left`, `height` or `margin`.

**C5. Back/forward cache and lazy content**

Make pages eligible for the back/forward cache (avoid `unload` handlers and `Cache-Control: no-store` on normal pages). Lazy-loaded sections should have reserved heights.

# Platform notes

## WordPress

- **Theme first.** Heavy multipurpose themes and page builders cause most problems. Check a default theme on a staging copy to see the gap.
- **Caching plugin** for full-page cache plus a CDN. One plugin for caching, not three.
- **Exclude the hero image from lazy-loading.** WordPress core adds `fetchpriority="high"` to the likely LCP image since 6.3, but themes and plugins can override it.
- **Plugin audit**: sliders, social feeds, chat widgets and analytics plugins often add JavaScript to every page. Remove or load only where needed.
- **Hosting**: if uncached TTFB is above about 1 s, the host is the bottleneck.

## Shopify

- Apps inject scripts on every page even after uninstall: check the theme code for leftovers.
- Use Shopify's `image_url` and `image_tag` filters to serve responsive, modern-format images, and set `loading: 'eager'` and `fetchpriority: 'high'` on the hero only.
- Keep the first section's slideshow simple: autoplaying carousels with large images are common LCP and INP problems.
- Review apps for review widgets, upsells and pop-ups; each adds main-thread work.

## React / Next.js and other JavaScript frameworks

- Use server-side rendering or static generation for landing and content pages.
- In Next.js use the built-in `Image` component with the `priority` prop on the LCP image (newer versions also accept `preload`/`fetchPriority`; check your version's docs), and `next/font` for fonts.
- Load third-party scripts with the framework's script loader using a deferred strategy.
- Watch hydration cost: large client components on the first screen delay every early interaction.

# Verify and report

1. Deploy the fix and re-run lab tests on the same URLs to confirm the cause is gone.
2. Field data updates on a **rolling 28-day window**, so give it 2 to 4 weeks before judging. In Search Console you can click *Validate fix* on an issue to start a 28-day monitoring session.
3. Log the before and after numbers in the tracker's *Fix Log* sheet. That table is the report most clients and managers want.

# One-page cheat sheet

**LCP over 2.5 s**

- TTFB high: cache pages, CDN, remove redirect hops, better hosting.
- LCP image lazy-loaded: remove `loading="lazy"`, add `fetchpriority="high"`.
- LCP image late: use `<img>` in HTML or `<link rel="preload">`.
- LCP image heavy: AVIF/WebP, `srcset`, under ~150 KB on mobile.
- Text LCP: font-display swap, preload one font, defer scripts.

**INP over 200 ms**

- Find the slow interaction (web-vitals attribution).
- Remove or delay third-party scripts.
- Show feedback, then `scheduler.yield()` / `setTimeout` before heavy work.
- Debounce inputs, use Web Workers, reduce re-renders, code-split.
- Keep the DOM small; virtualise long lists.

**CLS over 0.1**

- width/height on every image, `aspect-ratio` on embeds.
- min-height on ad slots, banners and dynamic widgets.
- `font-display: optional` or fallback metric overrides.
- Animate `transform`/`opacity` only.
- Avoid inserting content above what the user is reading.

*This playbook reflects Google's published Core Web Vitals definitions as of December 2026. Google reviews the metrics at most about once a year; check web.dev/vitals for any change.*

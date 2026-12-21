# Social Share Preview Checker

See how your links will look when someone shares them, for hundreds of pages at once. For each URL the actor reads the Open Graph and Twitter Card tags, works out the title, description and image that Facebook, LinkedIn, X, Slack and iMessage will show (including their fallbacks), loads the image to make sure it works, and lists what to fix.

## What it flags

- Missing og:title, og:description, og:image, og:url or twitter:card
- Preview images that don't load, aren't images, aren't https, are too small or are over 8 MB
- Titles and descriptions long enough to be cut off

## Typical uses

- Check every blog post or product page before a campaign
- Audit a client site's social previews alongside an SEO audit
- Catch pages that lost their share image after a redesign

## Output per URL

`shown` (the title, description and image people will see), every `og` and `twitter` tag, the image check, `issues` and `ok`.

## Pricing

You pay per URL checked. Pages that fail to load are free.

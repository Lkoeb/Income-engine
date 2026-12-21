# RSS and Atom Feed Reader to JSON

Turn any feed into clean, consistent JSON. Paste feed URLs, or just website addresses: if a page isn't a feed, the actor finds the feed it links to. RSS 2.0, Atom and RDF are all handled the same way.

## Output per item

`feedTitle`, `feedUrl`, `siteUrl`, `title`, `url`, `published` (ISO date), `author`, `categories`, `summary` (plain text), `contentHtml` and `contentText` (full text when the feed includes it), `image` and `guid`.

## Filters

- Only items published since a date
- Only items containing a keyword
- A maximum number of items per feed

## Typical uses

- **News and content monitoring:** schedule it daily and send new items to Slack, email or a sheet through Make, Zapier or n8n.
- **AI agents and newsletters:** feed fresh articles to an LLM for summaries or a digest.
- **Research:** collect a blog's or a competitor's publishing history.

## Pricing

You pay per item returned. Use the date or keyword filter to keep costs down on busy feeds.

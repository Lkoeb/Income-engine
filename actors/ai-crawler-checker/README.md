# AI Crawler Access Checker

Find out which AI crawlers a website lets in. For each site the actor reads robots.txt, applies the rules exactly as crawlers do (RFC 9309: user-agent groups, longest match, Allow wins ties, wildcards and `$`), and reports every major AI bot as allowed, blocked or partial. It also checks for an `llms.txt` file and the `X-Robots-Tag` header.

## Bots checked

GPTBot, OAI-SearchBot and ChatGPT-User (OpenAI), ClaudeBot, Claude-SearchBot and Claude-User (Anthropic), Google-Extended, Applebot-Extended, PerplexityBot and Perplexity-User, CCBot (Common Crawl), Bytespider, meta-externalagent, Amazonbot, cohere-ai and DuckAssistBot, with Googlebot and Bingbot for reference. Each result says what the bot is used for: training, AI search or fetching for a user.

## Why it matters

- **Publishers and SEOs:** make sure you are blocking AI training without blocking AI search engines that send traffic.
- **AI visibility audits:** check whether ChatGPT, Claude and Perplexity can read a brand's site at all.
- **Research:** measure how many sites in a list block AI crawlers.

## Output per website

`aiBotsAllowed`, `aiBotsBlocked`, `aiBotsPartial`, `blocksAllAiTraining`, `hasLlmsTxt`, `xRobotsTag`, the robots.txt status, and per-bot detail with the rule that matched for each path.

## Pricing

You pay per website checked. Unreachable sites are free.

## Notes

robots.txt is a request, not an enforcement mechanism. A missing robots.txt (404) means everything is allowed; a server error (5xx) means crawlers treat the site as blocked.

## Related

- [Website to Markdown for LLMs](https://apify.com/lktools/website-to-markdown)
- [Website SEO Audit](https://apify.com/lktools/website-seo-audit)

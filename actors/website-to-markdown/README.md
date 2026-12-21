# Website to Markdown for LLMs and RAG

Turn any web page, or a whole website, into clean Markdown that language models read well. Menus, cookie banners, sidebars, footers and scripts are removed. Headings, lists, tables, code blocks, links and images are kept, with every URL made absolute.

## Built for AI workflows

- **RAG and knowledge bases:** load docs sites, help centers and blogs into a vector store. Turn on chunking to get heading-aware pieces ready for embeddings.
- **AI agents:** give an agent a URL and get back readable Markdown it can reason over, with an approximate token count so you can stay inside the context window.
- **Content migration and archiving:** export a site's articles as Markdown files.

## Output per page

`url`, `title`, `description`, `lang`, `markdown`, `wordCount`, `approxTokens`, and `chunks` when chunking is on. Pages that fail to load are listed with the error.

## Options

- Convert a list of URLs, or crawl the same domain up to a page limit
- Main content only, or the whole page
- Keep or drop images and links
- Chunk size in characters (0 = off)

## Pricing

You pay per page converted. Failed pages are free, and the run stops cleanly at your spending limit.

## Notes

Pages are fetched as static HTML, so content that only appears after JavaScript runs may be missing. Please respect each site's terms and robots rules.

## Related

- [AI Crawler Access Checker](https://apify.com/lktools/ai-crawler-access-checker)
- [Sitemap URL Extractor](https://apify.com/lktools/sitemap-url-extractor)

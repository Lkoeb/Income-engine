# Email Security Checker: SPF, DMARC, DKIM, MX (Bulk)

Check the email authentication setup of hundreds of domains in one run. For each domain you get an A to F grade, the email provider behind it, and plain-English issues: missing SPF, a DMARC policy that only monitors, SPF that allows anyone to send, too many SPF lookups, no DKIM key and more.

## Checks

- **MX:** records and the email provider (Google Workspace, Microsoft 365, Zoho, Proton and others)
- **SPF:** present, one record only, final policy (-all, ~all, ?all, +all), estimated DNS lookups against the 10 limit, deprecated ptr
- **DMARC:** present, policy (none, quarantine, reject), subdomain policy, pct, reporting address
- **DKIM:** tries 20 common selectors (Google, Microsoft, SendGrid, Mailchimp/Mandrill, Amazon SES, Zoho and more), plus any you add
- **MTA-STS, TLS-RPT and BIMI** records

## Why people use it

- **IT and security agencies:** find prospects whose domains can be spoofed, with a clear grade to open the conversation.
- **Deliverability work:** Gmail and Yahoo require SPF, DKIM and DMARC for bulk senders. Check every client domain at once.
- **Audits and vendor reviews:** export a spreadsheet of email security across a portfolio of domains.

## Pricing

You pay per domain checked. Domains that fail to resolve are free.

## Notes

DKIM can only be confirmed for the selectors tried; a domain using an unusual selector may show "not found". Results reflect public DNS at the time of the run.

## Related

- [Website Technology Stack Detector](https://apify.com/lktools/website-tech-stack-detector)
- [Website Contact Details Extractor](https://apify.com/lktools/website-contact-extractor)

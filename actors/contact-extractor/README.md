# Website Contact Details Extractor

Turn a list of company websites into a clean contact sheet. For each site the actor reads the home page and the pages most likely to hold contact details (contact, about, team, imprint, legal) and returns one row with:

- **Emails** from mailto links, page text and structured data, lower-cased and de-duplicated, with no-reply addresses and image file names filtered out
- **Phone numbers** from tel links and structured data, normalized to digits
- **Social profiles:** Facebook, Instagram, LinkedIn, X, YouTube, TikTok, Pinterest and WhatsApp, skipping share buttons

## Typical uses

- Enrich a list of leads or partners with their public business contact channels
- Find the right inbox for partnership, press or support requests
- Check which companies in a list are on Instagram or LinkedIn

## Pricing

You pay per website processed, however many pages it reads. Sites that fail to load are free.

## Responsible use

The actor only reads what businesses publish on their own websites. You are responsible for using the results lawfully: follow anti-spam laws (such as CAN-SPAM and GDPR/ePrivacy in the EU), honor opt-outs and do not use it to collect data about private individuals.

## Related

- [Website Technology Stack Detector](https://apify.com/lktools/website-tech-stack-detector)
- [Email Security Checker](https://apify.com/lktools/email-dns-security-checker)

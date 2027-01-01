# Downly search and measurement

The public origin is https://downly.co.uk. Keep the Render host for processing. Leave the Vercel permanent www redirect in place. The sitemap uses the same data as the static routes. No lastmod is emitted because the content records lack verified individual revision dates.

## Page map

| Intent | Canonical path |
| --- | --- |
| Instagram and YouTube video downloader | / |
| Instagram video downloader for posts | /instagram-video-downloader |
| Instagram Reels downloader | /instagram-reel-downloader |
| YouTube video downloader | /youtube-video-downloader |
| YouTube Shorts downloader | /youtube-shorts-downloader |
| YouTube to MP4 with sound | /youtube-mp4-downloader |
| YouTube to MP3 and bitrate selection | /youtube-mp3-downloader |
| YouTube 720p and 1080p | /youtube-720p-downloader and /youtube-1080p-downloader |
| Online video downloader by URL | /video-downloader |
| Tutorials, mobile saving and download problems | /guides and /guides/why-video-downloads-fail |
| Service information | /about, /contact, /privacy, /terms, /copyright and /disclaimer |

The plural Reels alias permanently redirects to the established singular path. Use the canonical page in links. Keep unsupported Stories, photos, carousels, private media and guaranteed 4K out of search copy.

## Account setup

1. In [Google Search Console](https://search.google.com/search-console), add the Domain property downly.co.uk. Copy the DNS verification TXT value. In LCN Advanced DNS add a new TXT record at the blank root host, retain all existing records, save and click Verify in Search Console. For a URL-prefix property instead, choose https://downly.co.uk/ and HTML tag verification. Set GOOGLE_SITE_VERIFICATION to the content value alone in Vercel Production and redeploy. The pre-existing public verification token remains the fallback.
2. In Sitemaps submit https://downly.co.uk/sitemap.xml. Inspect the home, Reels, Shorts and video pages. Use Test live URL and request indexing for the canonical versions. Check the selected canonical after crawling. Review Page indexing, Performance and Core Web Vitals after data arrives.
3. In [Bing Webmaster Tools](https://www.bing.com/webmasters), import the verified Google property or add the site manually. For HTML verification set BING_SITE_VERIFICATION to the msvalidate.01 content, redeploy and verify. Submit the same sitemap.
4. Optional [IndexNow](https://www.indexnow.org/documentation) setup uses INDEXNOW_KEY, a dedicated public verification string of 8–128 letters, digits or hyphens. Generate it with openssl rand -hex 24 and set it in Vercel. After redeploy, check /indexnow.txt returns exactly the key. It returns 404 while unset. Only notify about changed public URLs. For example, after exporting the same key locally run

```sh
curl --get https://api.indexnow.org/indexnow \
  --data-urlencode 'url=https://downly.co.uk/guides/why-video-downloads-fail' \
  --data-urlencode "key=$INDEXNOW_KEY" \
  --data-urlencode 'keyLocation=https://downly.co.uk/indexnow.txt'
```

5. Optional Google Analytics requires an existing consent process. In GA4 Admin create a web stream for the canonical domain. Disable enhanced measurement, including file and form tracking, and automatic user-provided data collection. Set NEXT_PUBLIC_GA4_ID to the G- measurement ID and rebuild. Leave it unset until your consent manager can load the Google tag only following affirmative analytics consent. In the manager’s grant callback initialize the matching tag with send_page_view set to false, allow_google_signals and allow_ad_personalization_signals false, and set window.downlyAnalyticsConsent = true after initialization. On refusal or withdrawal set the flag false, revoke tag consent, and stop loading the tag. The app never loads GA4 itself. Test consent refusal, grant and withdrawal in a preview and check GA4 DebugView and network requests before enabling in production. Keep the free deployment ad-free.
6. Register choice as an event-scoped custom dimension. Events cover platform_detected, format_selected, quality_selected, analysis_failed, download_click, download_ready and download_failed. Only enumerated choices are sent. Ready means processing completed. Browser disk saves are outside the app’s visibility. Do not enable automatic link or form tracking, session replay or URL capture.
7. Review the privacy, terms and copyright text against actual hosting, retention, advertising and jurisdictional requirements. GitHub Issues is public. Provide a verified private contact before collecting sensitive notices. No designated legal agent has been asserted.

## Checks after deployment

Run npm test, npm run lint, npm run typecheck and npm run build. With npm start running, run node scripts/check-seo.mjs or pass https://downly.co.uk as its argument. In [Rich Results Test](https://search.google.com/test/rich-results) and [Schema.org Validator](https://validator.schema.org/) test the home, one tool and one guide. Check current eligibility separately from syntax. Valid markup does not guarantee a search feature or rankings.

Review queries and click-through rates by canonical page every month. Improve articles in response to actual support questions. Avoid publishing new pages for interchangeable search terms. Confirm link availability and test playback on real devices before adding quality claims.

## Release audit · 1 January 2027

This review covers the Next.js production build on the search branch. See [the full route, intent and file inventory](SEARCH-AUDIT.md). The existing domain and API rewrites stay in place. No environment changes, live sitemap submissions, analytics collection or production deployment are part of this review.

### Navigation and publishing

New public pages are /supported-sites, /all-tools, /faq, /help, /sitemap, /blog, /blog/mp4-vs-webm, /blog/compress-a-scanned-pdf and /blog/pdf-to-word-or-edit. New machine-readable endpoints are /manifest.webmanifest and /llms.txt. The latter is an experimental public reading list. Permanent redirects map /privacy-policy to /privacy, /terms-of-service to /terms, /dmca to /copyright and /social-media-video-downloader to /video-downloader. These preserve the established addresses. The copyright page explains the limits of public issue reporting. No private notice channel has been supplied.

Keep the 66 English canonical pages in a single XML sitemap. No paginated lists are necessary at this size. The HTML map links every other page. Maintain the origin in src/lib/site-config.ts, the public directory in src/lib/resources.ts and tool copy in src/lib/seo-data.ts or src/pdf/catalog.ts and src/pdf/answers.ts. Add a platform only after checking permission, a real authorised transfer with playback on both device classes, unsupported cases, and source restrictions. Update the URL policy and tests, platform status, device tips, special cases, related links, instructions and FAQ. Add the slug to src/lib/review.ts last. This list controls tool registration. The sitemap build checks for duplicate or missing tool fields. Review actual accuracy and semantic overlap manually.

Use the metadata language helper only for reviewed equivalents. English is unprefixed with en and x-default. Future routes use /language/path. Supply translated body, interface, metadata, document language, direction and schema together, then expose reciprocal alternates and sitemap links. Never publish a locale containing English fallback copy. See [Google's localized version guidance](https://developers.google.com/search/docs/specialty/international/localized-versions). Evaluate Hindi, Spanish, Portuguese, French, German, Arabic, Indonesian, Bengali, Urdu, Japanese, Korean, Turkish, Vietnamese, Italian, Russian, Thai, Tamil, Telugu and Marathi by actual market impressions, task success, editor availability and native review capacity. No Search Console export or reviewed translations were provided.

### Evidence and limits

- The current production Reel check returned 429 at analysis and health. A previous authorised public Instagram Reel produced a playable MP4 with sound. Availability is intermittent. Single public Instagram post URLs are recognised but were not independently verified end to end. A public URL is insufficient evidence of permission.
- A YouTube video ID matched a separately published Wikimedia Commons public-domain copy. Chrome retrieved and decoded the complete WebM on desktop and a simulated mobile viewport. A missing match was rejected. The directory distinguishes source attribution from hosting. There is no reliable general YouTube server transfer, MP3, guaranteed resolution or verified Shorts transfer. Use [YouTube's own upload instructions](https://support.google.com/youtube/answer/56100) when appropriate.
- The URL allowlist excludes Instagram Stories, Highlights, albums, Facebook, Facebook Reels, TikTok, Twitter/X, Pinterest, Reddit, Snapchat, LinkedIn, Threads, Vimeo, Dailymotion, Twitch, Tumblr, Telegram, WhatsApp Status, Bilibili, Rumble, Kick, Streamable, 9GAG, Imgur, Flickr, Bluesky, Mastodon, VK, OK.ru, Weibo, Douyin, Xiaohongshu, Kuaishou, Likee, Kwai, ShareChat, Moj, Josh, Chingari, Triller, Clapper, Lemon8, Bandcamp, SoundCloud, TED, Giphy, Tenor, Pexels, Pixabay, Mixkit, PeerTube, BitChute, Odysee, Newgrounds, Medal.tv and Coub. Further candidates include Loom, Wistia and Internet Archive item links. This is a product compatibility audit, not a permissions review of each provider. Prioritise official creator-enabled exports such as [TikTok](https://support.tiktok.com/en/using-tiktok/exploring-videos/video-downloads) and [Vimeo](https://help.vimeo.com/hc/en-us/articles/12426502581265-How-to-download-a-video-on-Vimeo) for research before engineering work.
- Search intent was assessed qualitatively from public results for link-based downloads, Reel saving on phones, PDF editing and conversion, plus observed failures. There are no volume, ranking or traffic estimates. Group browser, mobile, Mac and PC terms with the relevant task. Broad “all video” and 4K searches belong in the limits explanation. Avoid duplicate landing pages for synonyms. PNG and image input use /jpg-to-pdf, extraction uses /split-pdf, deleting uses /organize-pdf, annotation uses /pdf-editor. No standalone reader, resize, text-to-PDF, PDF-to-text or PDF-to-PNG pages were created.
- The SEO branch preserves static generation, self-hosted next/font output, route splitting and local PDF isolation. AVIF and WebP are enabled for Next image optimisation. Preview and history thumbnails remain lazy native images to keep private media URLs out of the image proxy. They account for the two lint warnings. Next manages compression and fingerprinted asset caching. Do not attach immutable caching to API responses or short-lived files.

### Crawler policy and schema

Public search agents inherit the wildcard allow rule with /api/ excluded. GPTBot, ClaudeBot and Applebot-Extended are excluded for training under [OpenAI](https://developers.openai.com/api/docs/bots), [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) and [Apple](https://support.apple.com/en-us/119829) controls. [Google-Extended](https://developers.google.com/crawling/docs/google-extended) covers both training and grounding, so it remains allowed under the training-only preference. This leaves some training possible. [Perplexity](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) search and [Brave](https://search.brave.com/help/brave-search-crawler) can access public text. Robots instructions are voluntary. Never use them as access control. PDF files stay in the browser. Avoid including sensitive data in URLs. The API and known result and input query variants get X-Robots-Tag exclusions. Crawlers blocked from fetching an endpoint may never see its response header.

Visible instructions, questions, article authors, breadcrumbs and lists supply the JSON-LD. WebApplication is a [SoftwareApplication subtype](https://schema.org/WebApplication). No invented rating or review is provided, so do not expect the [Google software app rich result](https://developers.google.com/search/docs/appearance/structured-data/software-app). No watch page qualifies for VideoObject. [Google's updates](https://developers.google.com/search/updates) and [HowTo announcement](https://developers.google.com/search/blog/2023/08/howto-faq-changes) rule out relying on FAQ and HowTo enhancements. Check Article and breadcrumb eligibility after deployment. Internal tests parse the graph and compare visible text. External validators and search inclusion remain unconfirmed. Follow [Google's AI guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [spam policies](https://developers.google.com/search/docs/essentials/spam-policies) and [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/Webmaster-Guidelines-30fba23a).

### Measurement setup

GOOGLE_SITE_VERIFICATION supports a comma-separated list replacing both existing public fallback tags. Preserve all active ownership values before changing it. Configure BING_SITE_VERIFICATION and INDEXNOW_KEY only for the matching property. Keep public verification keys separate from credentials.

For GTM, set NEXT_PUBLIC_GTM_ID, initialise the matching dataLayer through the consent manager and subscribe only to the downly_ prefixed custom events. Use choice alone, a fixed page location, blank referrer and no auto pageviews, query capture, user IDs or click variables. GTM takes priority over GA4 when configured and available. Use one destination. Do not relax PDF CSP to load third-party scripts. On isolated pages external tags can be blocked and no delivery is assumed. The integration leaves tag loading and consent management to the owner.

Additional events distinguish a verified Commons blob (download_received), a save action (save_click), PDF export (pdf_edit), conversion or document generation (pdf_result), tool_usage and tool_search (results or empty only). No raw query is transmitted. Server job completion does not measure a finished client transfer. Keep these measures separate when calculating success rates.

### 90-day plan

| Window | Work and decision |
| --- | --- |
| Days 1–14 | Check ownership and live headers, submit the production sitemap, sample canonical selection across each template and establish per-page impressions, clicks, indexed URLs, device split and error rates. Recheck Render before promoting video pages. |
| Days 15–30 | Review queries with impressions but weak clicks by device. Compare mobile save errors with support reports. Improve one title or opening answer per page and record a baseline. Audit crawl errors weekly. |
| Days 31–60 | Use recurring questions to test a scan-to-Word tutorial and a mobile storage walkthrough with owned samples. Link from the relevant tools. Publish only after reproducing the steps. Offer useful examples to relevant educator or accessibility communities without buying links. |
| Days 61–90 | Compare the next 28 days with the prior 28, by page and country. Track verified transfers separately from ready jobs, conversion outputs and failed searches. Sample a fixed set of answer-engine questions and record actual cited URLs. Consolidate overlapping pages and nominate one language for native review only if demand warrants it. |

After a production build set TEST_ORIGIN to the running test origin and CHROME_CHANNEL to chrome. Run node scripts/check-seo.mjs "$TEST_ORIGIN", node tests/search-pages.mjs and node tests/search-layout.mjs. Recheck field LCP, INP and CLS in Search Console once sufficient real traffic exists. [Lab metrics and field data differ](https://web.dev/articles/lab-and-field-data-differences).

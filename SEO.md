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

5. Optional Google Analytics requires an existing consent process. In GA4 Admin create a web stream for the canonical domain. Disable enhanced measurement, including file and form tracking, and automatic user-provided data collection. Set NEXT_PUBLIC_GA4_ID to the G- measurement ID and rebuild. Leave it unset until your consent manager can load the Google tag only following affirmative analytics consent. In the manager’s grant callback initialize the matching tag with send_page_view set to false, allow_google_signals and allow_ad_personalization_signals false, and set window.downlyAnalyticsConsent = true after initialization. On refusal or withdrawal set the flag false, revoke tag consent, and stop loading the tag. The app never loads GA4 itself. Test consent refusal, grant and withdrawal in a preview and check GA4 DebugView and network requests before enabling in production. Review the existing AdSense consent configuration separately.
6. Register choice as an event-scoped custom dimension. Events cover platform_detected, format_selected, quality_selected, analysis_failed, download_click, download_ready and download_failed. Only enumerated choices are sent. Ready means processing completed. Browser disk saves are outside the app’s visibility. Do not enable automatic link or form tracking, session replay or URL capture.
7. Review the privacy, terms and copyright text against actual hosting, retention, advertising and jurisdictional requirements. GitHub Issues is public. Provide a verified private contact before collecting sensitive notices. No designated legal agent has been asserted.

## Checks after deployment

Run npm test, npm run lint, npm run typecheck and npm run build. With npm start running, run node scripts/check-seo.mjs or pass https://downly.co.uk as its argument. In [Rich Results Test](https://search.google.com/test/rich-results) and [Schema.org Validator](https://validator.schema.org/) test the home, one tool and one guide. Check current eligibility separately from syntax. Valid markup does not guarantee a search feature or rankings.

Review queries and click-through rates by canonical page every month. Improve articles in response to actual support questions. Avoid publishing new pages for interchangeable search terms. Confirm link availability and test playback on real devices before adding quality claims.

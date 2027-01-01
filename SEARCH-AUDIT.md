# Downly search audit · 1 January 2027

See [SEO.md](SEO.md) for support evidence, publishing controls, verification steps, external account setup and the 90-day plan.

## Local production build

- Next build, typecheck, 26 unit tests and lint passed with two native thumbnail warnings. All 66 sitemap routes passed canonical, unique title and description, main content, heading order, social tag, alternate, JSON-LD, FAQ, instructions, link and reachability checks. Alias, missing-page and sensitive query tests passed. This checks exact duplicates only.
- Chrome layout checks at 320, 390, 768 and 1280 pixels covered all 66 pages. PDF navigation also passed at 640. Tests used simulated widths on desktop Chrome. No physical phone or Safari results are claimed.
- Real generated samples passed 26 PDF workspace cases, editor text and form tests, redaction, English, Hindi and Spanish OCR, summary and Spanish translation. Sign, form, redaction and OCR entry modes opened. Checks included 28 worker and licence assets and 136 ad-free responses. These checks do not certify every output or language.
- Download form validation, start-up recovery and cancellation passed. A separate Commons WebM was verified and decoded at 1280 and 390. The live Instagram test failed with HTTP 429 on analysis and health.

### Mobile Lighthouse on localhost

| Route | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| / | 100 | 100 | 100 | 100 | 1.1 s | 0 | 10 ms |
| /pdf-tools | 100 | 100 | 100 | 100 | 1.1 s | 0 | 10 ms |
| /supported-sites | 100 | 100 | 100 | 100 | 0.9 s | 0 | 10 ms |

Lighthouse 13.9.1 single lab runs on initial load. Field INP and live origin performance remain unmeasured. TBT is a separate lab metric.

## Keyword and intent map

These are editorial targets derived from the rendered pages. Query volumes were unavailable.

| Canonical route | Primary search phrase | User task or answer |
| --- | --- | --- |
| / | Online Video Downloader & Free PDF Editor | Edit, merge and compress PDFs in your browser for free. Check YouTube links for public-domain copies or check availability for authorised Instagram videos. |
| /about | About Downly, PDF Tools and Video Downloads | Learn how Downly processes PDFs in your browser, checks video links and finds public-domain copies on Wikimedia Commons. |
| /all-tools | Video and PDF tools by task | Choose a video link checker, online PDF converter, editor or document workflow. Browse tools by the result you need. |
| /blog | Practical video and PDF guides | Compare video formats, choose a PDF conversion method and check file quality with practical examples from Downly. |
| /blog/compress-a-scanned-pdf | How to compress a scanned PDF without losing fine print | Keep the original and compare one difficult page at the same zoom before and after compression. Small digits usually reveal damage before headings do. |
| /blog/mp4-vs-webm | MP4 vs WebM on a phone or computer | Choose a file your destination can open. A smaller WebM that plays in a browser may still fail in a presentation app that expects MP4. |
| /blog/pdf-to-word-or-edit | Edit a PDF or convert it to Word? | Edit in place for a short correction. Convert to Word when paragraphs need to move. A scanned page needs text recognition before either approach can reuse the words. |
| /compare-pdf | Compare PDF Online | See visual changes and compare extracted text. Add the original first and revised copy second. Inspect highlighted pixels and page text. |
| /compress-pdf | Compress PDF Online | Reduce file size with three quality presets. Choose a level. Recommended and high rebuild pages as JPEG images, removing text and interactivity. |
| /contact | Contact Downly and Report a Download Problem | Report a Downly problem through the public project tracker. See what information helps diagnose a download error and what to keep out of public posts. |
| /copyright | Copyright Concerns and Removal Requests | Find out how to report a copyright concern involving Downly, distinguish temporary files from source posts and avoid sharing sensitive details publicly. |
| /crop-pdf | Crop PDF Online | Trim the visible edges of your pages. Drag on the preview or adjust the four margins. Cropping hides content and is not redaction. |
| /disclaimer | Downly Disclaimer and Media Quality Limits | Understand Downly’s independence from source platforms, how video resolution and audio quality vary, and why download options can change between requests. |
| /excel-to-pdf | Excel to PDF Online | Turn XLS and XLSX sheets into printable pages. Set print areas in your original spreadsheet for best results. |
| /faq | Downly questions and answers | Find quick answers about saving videos on phones, working with PDF files, download permissions and temporary storage. |
| /guides | Instagram and YouTube Video Download Guides | Learn how to save Reels and Shorts on a phone or computer, choose between MP4 and MP3, compare video resolutions and troubleshoot common download errors. |
| /guides/how-to-convert-youtube-videos-to-mp3 | How to Save YouTube Audio as an MP3 File | Choose an MP3 bitrate for your own YouTube recording. Estimate audio file size from duration and bitrate and check the result on a phone or computer. |
| /guides/how-to-download-instagram-reels | How to Download Instagram Reels on Your Phone | Copy a Reel link, check that you have the right video and save an MP4. Learn how a browser download differs from a saved post inside Instagram. |
| /guides/how-to-download-instagram-videos-on-mobile | Save Instagram Videos on iPhone and Android | Find an Instagram MP4 after a mobile download, move it from Files to Photos on iPhone and check the Downloads folder on Android before trying again. |
| /guides/how-to-download-youtube-shorts | How to Download YouTube Shorts to Your Phone | Check a YouTube Short for an available vertical MP4, check its orientation and locate it on your phone. Fix common mistakes when copying a link from the Shorts feed. |
| /guides/how-to-download-youtube-videos-in-1080p | Choosing 720p or 1080p for YouTube Downloads | Compare 720p and 1080p MP4 options for a YouTube video. Learn to read portrait and landscape dimensions and understand why Full HD can be missing. |
| /guides/how-to-download-youtube-videos-in-mp4 | How to Download a YouTube Video as an MP4 | Check whether a public YouTube link has a playable MP4. Test both sound and picture, then troubleshoot a silent clip or an audio-only file. |
| /guides/why-video-downloads-fail | Why Video Downloads Fail and What to Check | Identify whether a video download stopped at the link check, file preparation or browser save step. Learn when to retry and when to ask for the original. |
| /help | Troubleshoot a download or PDF | Find the step that failed, recover a missing download or diagnose a blank PDF result before contacting Downly. |
| /html-to-pdf | HTML to PDF Online | Create a text PDF from safe HTML content. Paste markup, choose a file or load a permitted page. Scripts, styles and remote images are omitted. |
| /instagram-reel-downloader | Instagram Reels Downloader and MP4 Link Check | Check an Instagram Reel link for available downloads. Server rate limits can interrupt processing. Learn how to find a saved MP4 on your phone. |
| /instagram-video-downloader | Instagram Video Downloader for Public Posts | Check a single public Instagram post for an available MP4. Learn which single posts work, how to check the preview and where to find the file on mobile. |
| /jpg-to-pdf | JPG, PNG and WebP to PDF Converter | Combine JPG, PNG and WebP pictures into a PDF. Reorder images and choose paper size, margins and orientation. |
| /merge-pdf | Merge PDF Files Online | Combine documents in the order you choose. Drag files into order or use the move arrows. |
| /ocr-pdf | OCR PDF Online | Recognize English, Hindi or Spanish text in scans. Choose the OCR language, run OCR page or OCR scans, then review uncertain words. |
| /organize-pdf | Organize, Reorder and Delete PDF Pages | Insert, rearrange, duplicate, rotate and remove pages. Add more PDFs to insert pages. Use the thumbnail controls to build your sequence. |
| /page-numbers | Add Page Numbers to PDF Online | Add custom page counters to a document. Set the starting number, font, format and placement. |
| /pdf-editor | Free PDF Editor – Edit PDF Text Online | Change text, draw, annotate and add images. Select a text object or choose a toolbar action. Review the changes before exporting. |
| /pdf-forms | PDF Form Filler and Form Creator | Fill existing fields or create interactive forms. Choose Forms and click a page to add a field. Keep Flatten forms off for interactive output. |
| /pdf-to-excel | PDF to Excel Online | Extract aligned text into spreadsheet rows and columns. Use a digital PDF with spaced columns. Check inferred cell boundaries before calculating. |
| /pdf-to-jpg | PDF to JPG Online | Render every page as a high-quality JPEG. Choose a resolution. Multiple images are packaged in a ZIP. |
| /pdf-to-markdown | PDF to Markdown Online | Extract headings, paragraphs, lists, links and tables. Use selectable text. Review inferred heading levels and spacing. |
| /pdf-to-pdfa | PDF to PDF/A Online | Build and validate an image-based PDF/A-2b copy. Pages become images. Text search, links, forms and signatures are lost. Download requires a PDF/A-2b pass. |
| /pdf-to-powerpoint | PDF to PowerPoint Online | Create a slide deck with one image per page. Review the pages to include. Slides preserve the page image, not editable objects. |
| /pdf-to-word | PDF to Word Online | Turn selectable text into editable Word paragraphs. Check the reading order. Graphics and exact page layout are not reconstructed. |
| /pdf-tools | PDF Tools – Edit, convert and organize documents | Use 32 free PDF tools in your browser. Edit text, merge files, compress PDFs, convert documents and recognize text in scans without uploading your files. |
| /pdf-workflow | Create a Workflow Online | Chain PDF steps and save a reusable recipe. Order your steps. Merge goes first and protection last. Passwords are never stored in recipes. |
| /powerpoint-to-pdf | PowerPoint to PDF Online | Export slides from PPT and PPTX presentations. Check slide dimensions. Animation and video become static. |
| /privacy | Privacy, Temporary Files and Download History | See how Downly processes submitted video URLs, temporary media and local download history. Learn what clearing history removes and how to manage browser data. |
| /protect-pdf | Protect PDF Online | Require a password to open your PDF. Choose a strong, unique password and save it separately. Downly cannot recover it. |
| /redact-pdf | Redact PDF Online | Remove sensitive content by rebuilding every page. Mark each region with Redact. Export and check the rebuilt images before sharing. |
| /repair-pdf | Repair PDF Online | Try to rebuild damaged PDF cross-references. Run a structural rewrite. Review every page because missing content cannot always be recovered. |
| /rotate-pdf | Rotate PDF Online | Turn selected pages or the whole document. Choose a clockwise angle and enter the pages to turn. |
| /scan-to-pdf | Scan to PDF Online | Straighten and enhance a photo of a document. Capture a page on a contrasting surface and adjust the detected corners. |
| /sign-pdf | Sign PDF Online | Draw, type or upload an electronic signature. Place and resize your signature. These visual marks are not digital certificates. |
| /sitemap | Downly site map | Find a Downly page by name, from video and PDF tools to step-by-step tutorials, support and privacy information. |
| /split-pdf | Split PDF and Extract Pages Online | Save separate pages, ranges or fixed-size groups. Select individual pages, enter ranges or set an interval. |
| /summarize-pdf | AI PDF Summarizer Online | Rank passages locally or use a supported browser AI model. Choose a summary length or enter a question. Local ranking selects passages from your document. |
| /supported-sites | Which video links does Downly accept? | Downly checks Instagram and YouTube links. Compare verified downloads, conditional formats and unsupported sources before pasting a URL. |
| /terms | Terms of Use for Downly Video and PDF Tools | Read the conditions for using Downly with authorized public media, including platform rules, source restrictions and responsible use of temporary files. |
| /translate-pdf | Translate PDF Online | Translate page text with an on-device language model. Choose two languages, allow the language pack to load and review the translated text and PDF. |
| /unlock-pdf | Unlock PDF Online | Open a protected PDF with its valid password. Enter the password only for a document you are authorized to unlock. Store the unprotected copy securely. |
| /video-downloader | Online Video Downloader by Link for MP4 and MP3 | Check a YouTube or Instagram URL for available downloads. Identify a supported link, check available video and audio formats and resolve common link errors. |
| /watermark-pdf | Watermark PDF Online | Place a text or image mark on each page. Set its position, angle and opacity before applying it. |
| /word-to-pdf | Word to PDF Online | Convert DOC or DOCX documents with LibreOffice. Use a desktop browser and check page breaks after font substitution. |
| /youtube-1080p-downloader | YouTube 1080p Options and Full HD Dimensions | Check whether a YouTube video offers a 1080p MP4. Compare source dimensions, understand missing Full HD options and choose a smaller file if needed. |
| /youtube-720p-downloader | YouTube 720p Options and HD File Sizes | Compare 720p YouTube options for a smaller screen or limited storage. Compare HD dimensions and estimated file sizes before saving a video to your device. |
| /youtube-mp3-downloader | YouTube MP3 Availability and Bitrate Guide | Check audio availability for an authorised YouTube recording. Compare 128 to 320 kbps target bitrates and estimate how much storage a spoken recording will need. |
| /youtube-mp4-downloader | YouTube MP4 Availability and Playback Checks | Check for an authorised YouTube MP4 with sound. Check available streams, choose a resolution and troubleshoot files that play audio without a picture. |
| /youtube-shorts-downloader | YouTube Shorts Link and Format Checker | Check a YouTube Short for an available copy. Check the vertical frame size, save the clip and locate it in your mobile browser’s downloads. |
| /youtube-video-downloader | YouTube Video Downloader – Public Domain Check | Check a YouTube link for a public-domain copy on Wikimedia Commons. Review its source, licence and file format before saving. |

## Changed files

- `.env.example`
- `SEARCH-AUDIT.md`
- `SEO.md`
- `eslint.config.mjs`
- `next.config.ts`
- `package.json`
- `scripts/check-seo.mjs`
- `src/app/[slug]/page.tsx`
- `src/app/blog/[slug]/page.tsx`
- `src/app/guides/[slug]/page.tsx`
- `src/app/guides/page.tsx`
- `src/app/layout.tsx`
- `src/app/llms.txt/route.ts`
- `src/app/manifest.ts`
- `src/app/page.tsx`
- `src/app/pdf-editor/editor.tsx`
- `src/app/pdf-tools/page.tsx`
- `src/app/robots.ts`
- `src/app/sitemap.ts`
- `src/components/DownloadResult.tsx`
- `src/components/Footer.tsx`
- `src/components/MediaPreview.tsx`
- `src/components/PublicVideoCard.tsx`
- `src/components/Resource.tsx`
- `src/components/StructuredData.tsx`
- `src/components/ToolLandingView.tsx`
- `src/lib/analytics.ts`
- `src/lib/guides-data.ts`
- `src/lib/info.ts`
- `src/lib/resources.ts`
- `src/lib/review.ts`
- `src/lib/seo-data.ts`
- `src/lib/site-config.ts`
- `src/pdf/Dashboard.tsx`
- `src/pdf/ToolPage.tsx`
- `src/pdf/Workspace.tsx`
- `src/pdf/catalog.ts`
- `tests/analytics.test.mjs`
- `tests/pdf-navigation.mjs`
- `tests/search-layout.mjs`
- `tests/search-pages.mjs`

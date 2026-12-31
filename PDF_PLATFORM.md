# Downly PDF preview

This branch adds /pdf-tools and 32 destinations to the existing Next app. The catalog in src/pdf/catalog.ts drives the routes, sitemap, header, filters and related tools. Five tasks reuse the editor. The other tasks load processing modules only after interaction. The homepage remains the downloader.

## Run and verify

Use Node 24 and npm. Run npm ci --include=dev, npm run build and npm start. Keep dev dependencies during installation for the esbuild postinstall step. Generated public/pdfjs assets are ignored by Git and created by scripts/pdf-assets.mjs. No PDF secrets, API accounts, queues or Render worker are needed.

With Chrome installed, run these commands from a second terminal. Use a fresh shell without backend overrides for the local SEO check.

```sh
export CHROME_CHANNEL=chrome
npm run lint
npm run typecheck
npm test
node scripts/check-seo.mjs
node tests/downloader-browser.mjs
node tests/pdf-browser.mjs
npm run test:pdf-platform
node tests/pdf-navigation.mjs
node tests/pdf-language.mjs
node tests/pdf-release.mjs
```

The platform test generates non-sensitive files in ignored bin/platform-test. Run the navigation test after it. The language suite downloads real on-device models and exercises English and Hindi summaries and four translation directions. Use CHROME_CHANNEL=chrome and TEST_ORIGIN to override the browser and local origin. On first use a model can download up to 200 MB directly from Hugging Face. The host sees the model request. Inference runs locally in a disposable WebAssembly worker. No PDF or extracted text goes to a model API. The build retrieves only checksum-pinned browser runtime files from jsDelivr.

Short summaries, key points and Hindi summaries use multilingual MiniLM sentence similarity when Browser AI is selected. Detailed English summaries use FLAN-T5 Small with an excerpt for checking context. These compact models can miss important facts. Always check the cited pages. The default ranking, chapter and Q&A modes extract source passages without a download. OPUS-MT supports English to Hindi, French or Spanish and Hindi to English. Other pairs depend on browser Translator availability. Translation provides copyable text and a flattened PDF. White overlays can cover artwork and translated lines may be squeezed. Check rotated pages and special scripts manually.

## Privacy, limits and compatibility

* Local files only. The HTML URL option is a browser GET to an allowlisted HTTPS English Wikipedia article with credentials and redirects disabled. The remote site sees the request. CORS may deny it. Paste markup or provide a saved HTML file instead. The parser never executes page code and exports readable text as page images.
* Default limit 20 MB per file, 50 MB total, 12 inputs, up to 100 pages in the general workspace. The comparison limit is 30 pages and the editor has its own limits. Work is serialized per workspace and timed out after 120 seconds or 300 seconds for Office and 600 seconds for models. Some browser-side synchronous operations cannot be interrupted until they yield. Prefer small files on mobile. This is not a security audit or a guarantee against decompression bombs. Open only trusted Office documents. Modern Office archives with macro payloads, embedded objects and external link folders are rejected. Legacy binary formats lack the same archive inspection.
* The Office engine is a dedicated Web Worker with cross-origin isolation. Its Emscripten bindings need dynamic code generation inside the worker. Worker network reads are restricted to blobs; its scripts are self-hosted. Conversion pages suppress advertising. No new server file upload or PDF API exists. No server temporary files or model costs. Hosting bandwidth counts against plan quotas. Office assets are about 80 MB compressed. Validation adds about 30 MB, OCR loads language packs separately. Do not preload them on the homepage.
* Workflow settings are stored only when explicitly saved. Text watermarks are stored in the recipe. Passwords, image files and PDFs are excluded. The existing editor offers optional tab drafts and signature storage. Electronic signatures are visual only. Requesting a signature opens a local email draft. Users must choose recipients and attach the document themselves.
* Merging, splitting and organizing copy pages, not document-level forms, outlines or signatures. Compression may choose a smaller structural rewrite or keep the original if neither preset saves bytes. Image-based modes lose text, tags and interactive objects. Cropping only changes the visible box. Use Redact for sensitive data, inspect the rendered output and keep the original private. Text extraction, spreadsheet columns and Markdown structure are heuristic. Word export reconstructs text, PowerPoint exports image slides. Use OCR before extracting from scans. JPG output renders pages only.
* PDF/A-2b output is intentionally flattened before LibreOffice export, then validated in a separate veraPDF worker. Failed validation prevents download. Do not infer accessibility, semantic structure or institutional acceptance from a machine check.
* See public/pdf-licenses/index.txt and the generated license files for dependencies and sources. The validator ships an unmodified @typfolio/verapdf-wasm binary with mixed licenses including the GraalVM Free Terms and Conditions. Keep the service free. Before any paid use, review the terms and replace the validator if needed. LibreOffice WASM is MPL-2.0. No commercial license was bought. No Ghostscript or PyMuPDF dependency.
* Vercel preview access follows the project's existing deployment protection. The free deployment is non-commercial. Advertising scripts, slots and publisher metadata are removed. Keep any advertising environment variables unset.

## Browser verification matrix

These results cover the listed synthetic samples on a local production build in Chrome. They do not certify arbitrary documents, languages or device capabilities. All processing below runs in the browser.

| Tool and route | Status | Method | Passing sample check | Dependency or limit |
|---|---|---|---|---|
| Merge /merge-pdf | Implemented | Page copy | Four pages and reordered content | Page content only |
| Split /split-pdf | Implemented | Page extraction | Two single-page PDFs in ZIP | Page content only |
| Organize /organize-pdf | Implemented | Page copy | Three output pages | Page content only |
| Rotate /rotate-pdf | Implemented | Rotation metadata | 90 degrees | PDF reader |
| Crop /crop-pdf | Implemented | Crop box | Changed page bounds | Hidden content retained |
| Compress /compress-pdf | Implemented | Rewrite or rasterize | Reopened PDF | Savings vary |
| Repair /repair-pdf | Limited | Structural recovery | Damaged object fixture | Cannot reconstruct missing bytes |
| OCR /ocr-pdf | Implemented | Tesseract | English, Hindi, Spanish and two-page export | Language data and scan quality |
| PDF to Word /pdf-to-word | Limited | Text reconstruction | DOCX invoice text | Layout can change |
| PDF to PowerPoint /pdf-to-powerpoint | Limited | Render to slides | Second slide exists | Image slides |
| PDF to Excel /pdf-to-excel | Limited | Column detection | XLSX amount | Heuristic tables |
| PDF to JPG /pdf-to-jpg | Implemented | Page rendering | JPEG ZIP contents | Raster output |
| PDF/A /pdf-to-pdfa | Limited | Office export and veraPDF | Two pages passed validation | Flattened 2b, free service only |
| Markdown /pdf-to-markdown | Limited | Text and link extraction | Invoice in Markdown | Structure inferred |
| Word /word-to-pdf | Implemented | LibreOffice WASM | DOC and DOCX | Browser memory and fonts |
| PowerPoint /powerpoint-to-pdf | Implemented | LibreOffice WASM | PPT and PPTX | Browser memory and fonts |
| Excel /excel-to-pdf | Implemented | LibreOffice WASM | XLS and XLSX | Print layout and fonts |
| JPG /jpg-to-pdf | Implemented | Image embedding | One-page export | Decodable images |
| HTML /html-to-pdf | Limited | Safe text extraction | Markup, allowed article and URL rejection | No CSS fidelity, article allowlist |
| Scan /scan-to-pdf | Implemented | Image processing | One-page export | Image input |
| Editor /pdf-editor | Implemented | PDFium and PDF edits | Desktop and mobile text and forms | Font coverage |
| Watermark /watermark-pdf | Implemented | Text or image overlay | Draft and image fixtures | Local assets |
| Numbers /page-numbers | Implemented | Text overlay | Page 1 of 2 | Check margins |
| Forms /pdf-forms | Implemented | AcroForm | Text, checkbox, dropdown, radio | PDF reader support |
| Sign /sign-pdf | Limited | Graphic overlay | Signature image in PDF | Visual only |
| Unlock /unlock-pdf | Implemented | QPDF | Known password and wrong-password rejection | Authorized password required |
| Protect /protect-pdf | Implemented | QPDF | Encrypted output | Keep password safe |
| Redact /redact-pdf | Implemented | Flatten to images | Rotated crop and no source text | Review pixels |
| Compare /compare-pdf | Implemented | Page and text differences | Reopened comparison file | 30 pages |
| Summarize /summarize-pdf | Limited | Ranking, MiniLM or FLAN | English and Hindi downloads with page references | Optional model download, check generated facts |
| Translate /translate-pdf | Limited | OPUS-MT and canvas | EN to HI, ES and FR plus HI to EN | Model download, other pairs browser-dependent |
| Workflow /pdf-workflow | Implemented | Sequential steps | Encrypted four-page output, password excluded from saved recipe | Compatible steps only |

## Shared preview checks

Set PREVIEW_URL privately to the full Vercel share URL. Do not commit the link or include it in test reports. Use a permitted public sample for TEST_VIDEO_URL. Keep PREVIEW_URL unset for local runs and set TEST_ORIGIN to the local build instead. The browser tests use generated files. Chrome at 390 pixels emulates a touch device. The 1280-pixel run uses desktop Chrome. Neither replaces testing physical devices.

```sh
export CHROME_CHANNEL=chrome
for size in 390 1280; do
  export TEST_WIDTH=$size PDF_TEST_DIR=bin/preview-$size/
  node tests/pdf-platform.mjs
  node tests/pdf-browser.mjs
  node tests/pdf-navigation.mjs
  node tests/pdf-language.mjs
  node tests/pdf-startup.mjs
  node tests/downloader-browser.mjs
  node tests/downloader-live.mjs
done
```

The platform suite creates the protected PDF and Office fixtures for later tests. The startup suite holds back scripts and interrupts one Office runtime asset request. The live downloader suite checks the MP4 container and decodes a video frame. The live check requires access to the original video from the configured media host.

On preview commit a7f1c4c both sizes produced downloads from all 32 routes after network retries. PDF/A had a blocked PDF.js worker with a successful fallback. The new check treats that worker failure as a regression. The live video analysis request failed on both the preview and production. Render logged source unavailability, restriction or rate limiting. A separate local test with a generated MP4 and a fixture extractor passed the app queue, conversion, delivery and frame decoding checks. This does not establish live provider availability.

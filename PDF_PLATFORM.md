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
```

The platform test generates non-sensitive files in ignored bin/platform-test. Run the navigation test after it. To test the optional language pack separately, use PDF_TEST_DIR=bin/translation/ node tests/pdf-platform.mjs translate-pdf. Browser AI requires a supported desktop browser, storage and model availability. A browser may download model files. No document text is sent to an external AI endpoint. The ranking, chapter and Q&A features extract source passages. They do not generate new answers. The optional Summarizer API generates per-page summaries. Translation draws on flattened pages and may cover artwork or overflow. Check rotated pages and special scripts manually.

## Privacy, limits and compatibility

* Local files only. The HTML URL option is a browser GET to an allowlisted HTTPS English Wikipedia article with credentials and redirects disabled. The remote site sees the request. CORS may deny it. Paste markup or provide a saved HTML file instead. The parser never executes page code and exports readable text as page images.
* Default limit 20 MB per file, 50 MB total, 12 inputs, up to 100 pages in the general workspace. The comparison limit is 30 pages and the editor has its own limits. Work is serialized per workspace and timed out after 120 seconds or 300 seconds for Office. Some browser-side synchronous operations cannot be interrupted until they yield. Prefer small files on mobile. This is not a security audit or a guarantee against decompression bombs. Open only trusted Office documents. Modern Office archives with macro payloads, embedded objects and external link folders are rejected. Legacy binary formats lack the same archive inspection.
* The Office engine is a dedicated Web Worker with cross-origin isolation. Its Emscripten bindings need dynamic code generation inside the worker. Worker network reads are restricted to blobs; its scripts are self-hosted. Conversion pages suppress advertising. No new server file upload or PDF API exists. No server temporary files or model costs. Hosting bandwidth counts against plan quotas. Office assets are about 80 MB compressed. Validation adds about 30 MB, OCR loads language packs separately. Do not preload them on the homepage.
* Workflow settings are stored only when explicitly saved. Text watermarks are stored in the recipe. Passwords, image files and PDFs are excluded. The existing editor offers optional tab drafts and signature storage. Electronic signatures are visual only. Requesting a signature opens a local email draft. Users must choose recipients and attach the document themselves.
* Merging, splitting and organizing copy pages, not document-level forms, outlines or signatures. Compression may choose a smaller structural rewrite or keep the original if neither preset saves bytes. Image-based modes lose text, tags and interactive objects. Cropping only changes the visible box. Use Redact for sensitive data, inspect the rendered output and keep the original private. Text extraction, spreadsheet columns and Markdown structure are heuristic. Word export reconstructs text, PowerPoint exports image slides. Use OCR before extracting from scans. JPG output renders pages only.
* PDF/A-2b output is intentionally flattened before LibreOffice export, then validated in a separate veraPDF worker. Failed validation prevents download. Do not infer accessibility, semantic structure or institutional acceptance from a machine check.
* See public/pdf-licenses/index.txt and the generated license files for dependencies and sources. The validator ships an unmodified @typfolio/verapdf-wasm binary with mixed licenses including the GraalVM Free Terms and Conditions. Keep the service free. Before any paid use, review the terms and replace the validator if needed. LibreOffice WASM is MPL-2.0. No commercial license was bought. No Ghostscript or PyMuPDF dependency.
* Vercel preview access follows the project's existing deployment protection. Keep this branch separate from production pending review.

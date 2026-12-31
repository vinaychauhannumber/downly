# Browser PDF editor

Open /pdf-editor. The editor needs no PDF API, Python interpreter, Docker service, ticket secret, commercial PDF SDK or additional hosting plan. It works separately from Downly’s existing media routes. No changes to Render billing, Vercel configuration or media environment variables are required. Hosting bandwidth and platform usage limits still apply.

## Build and test

Use Node 24 and run `npm ci --include=dev`. The postinstall script copies version-matched PDF.js, PDFium and Tesseract assets from npm into ignored public/pdfjs and bundles scripts/pdf-engine.mjs with esbuild. Run `node scripts/pdf-assets.mjs` after editing that worker. Never deploy with install scripts disabled. Build with `npm run build` and start with `npm start`. Vercel installs dependencies by default. Render's existing build.sh includes development dependencies.

Run `npm test`, `npm run lint`, `npm run typecheck` and `node scripts/check-seo.mjs`. Against a local server run `CHROME_CHANNEL=chrome npm run test:pdf-browser` or install Playwright Chromium and omit CHROME_CHANNEL. PORT defaults to 3000. The browser test makes its own synthetic documents, checks original text removal and neighboring content with PDF.js, verifies fields, rotation, redaction structure and OCR edits, and observes requests for uploads.

## Processing

The browser creates a disposable Web Worker and loads local PDFium WebAssembly. Page object indices refer to the original file. Export removes targeted native objects in descending order, regenerates the content stream, checks the character count and saves a new copy. pdf-lib draws selectable replacements and handles forms, page assembly, graphics and images. This removes the displayed source text object. The temporary screen mask is preview-only. Ordinary editing is not a secure way to remove confidential data.

Tesseract.js downloads the selected language from Downly on demand and recognizes PDF.js page renderings locally. English, Spanish and Hindi are included. Recognized text is initially invisible and searchable. Replacing a scanned line covers the pixels with white and prints the correction. Use Redact for permanent removal. Redacted exports rebuild the entire file from rendered images, losing searchability, links and forms. Verify coverage manually before sharing.

Files and passwords remain in browser memory. Optional tab drafts and saved signatures use unencrypted sessionStorage and localStorage respectively. Do not save them on shared devices. Third-party scripts are blocked on direct editor loads. The editor uses self-hosted assets and does not send PDFs to a conversion service.

## Limits

20 MB per file, 300 output pages. Large files may exceed device memory. A modern browser with WebAssembly, OffscreenCanvas and workers is required. Reliable existing-text editing is limited to accessible horizontal top-level text objects. Nested forms, outlines, unusual encodings, rotated glyphs and some subset fonts may not be editable. Standard fonts are matched approximately with limited Noto fallback. Complex scripts, text shaping, typography and wrapping require review. OCR can miss words and layout. Signed files can lose signature validity. Encrypted inputs require editing permission and export unencrypted. Flatten forms and reopen the export before merging or reordering a form document. JavaScript, XFA and embedded-file references may be discarded. This tool is not a malware sanitizer.

## Licenses

PDFium uses a BSD-style license. The EmbedPDF PDFium bindings, pdf-lib and @pdf-lib/fontkit use MIT. PDF.js and Tesseract use Apache 2.0. Noto Sans, Caveat and Dancing Script use SIL OFL. See public/pdf-licenses/index.txt and the notices copied by scripts/pdf-assets.mjs. PyMuPDF and MuPDF are not used. Keep notices with distributed assets.

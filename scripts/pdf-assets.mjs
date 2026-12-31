import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('public/pdfjs', { recursive: true });
for (const asset of [
  'build/pdf.worker.min.mjs',
  'cmaps',
  'standard_fonts',
  'wasm',
  'LICENSE',
])
  cpSync('node_modules/pdfjs-dist/' + asset, 'public/pdfjs/' + asset, {
    recursive: true,
  });
import { buildSync } from 'esbuild';
import { existsSync, readdirSync } from 'node:fs';
function asset(src, dest) {
  cpSync('node_modules/' + src, 'public/pdfjs/' + dest, { recursive: true });
}
asset('@embedpdf/pdfium/dist/pdfium.wasm', 'pdfium.wasm');
asset('@embedpdf/pdfium/LICENSE.pdfium', 'LICENSE.pdfium');
asset('tesseract.js/dist/worker.min.js', 'ocr/worker.min.js');
for (const file of readdirSync('node_modules/tesseract.js-core').filter((f) =>
  f.endsWith('lstm.wasm.js'),
))
  asset('tesseract.js-core/' + file, 'ocr/' + file);
for (const lang of ['eng', 'spa', 'hin'])
  asset(
    '@tesseract.js-data/' +
      lang +
      '/4.0.0_best_int/' +
      lang +
      '.traineddata.gz',
    'ocr/' + lang + '.traineddata.gz',
  );
for (const script of ['latin-ext', 'devanagari', 'cyrillic', 'greek'])
  asset(
    '@fontsource/noto-sans/files/noto-sans-' + script + '-400-normal.woff2',
    script + '.woff2',
  );
for (const pkg of [
  '@embedpdf/pdfium',
  'pdf-lib',
  'tesseract.js',
  'tesseract.js-core',
  '@fontsource/noto-sans',
  '@pdf-lib/fontkit',
]) {
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt'])
    if (existsSync('node_modules/' + pkg + '/' + name))
      asset(pkg + '/' + name, 'licenses/' + pkg.replace('/', '-') + '.txt');
}
buildSync({
  entryPoints: ['scripts/pdf-engine.mjs'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  minify: true,
  outfile: 'public/pdfjs/editor.js',
});

import { readFileSync, writeFileSync } from 'node:fs';
import wawoff2 from 'wawoff2';
// Fontkit cannot reliably subset transformed WOFF2 composite glyphs.
for (const script of ['latin-ext', 'devanagari', 'cyrillic', 'greek']) {
  const base = 'public/pdfjs/' + script;
  writeFileSync(
    base + '.ttf',
    await wawoff2.decompress(readFileSync(base + '.woff2')),
  );
}
import { gzipSync } from 'node:zlib';
asset('@neslinesli93/qpdf-wasm/dist/qpdf.wasm', 'qpdf.wasm');
asset('@neslinesli93/qpdf-wasm/LICENSE', 'licenses/qpdf-wrapper.txt');
buildSync({
  entryPoints: ['scripts/qpdf.mjs'],
  external: ['fs', 'path'],
  drop: ['console'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  minify: true,
  outfile: 'public/pdfjs/qpdf.js',
});
const office = '@matbee/libreoffice-converter/';
for (const name of ['soffice.js', 'soffice.worker.js'])
  asset(office + 'wasm/' + name, 'office/' + name);
for (const name of ['soffice.wasm', 'soffice.data']) {
  const bytes = readFileSync('node_modules/' + office + 'wasm/' + name);
  writeFileSync(
    'public/pdfjs/office/' + name + '.bin',
    gzipSync(bytes, { level: 3 }),
  );
}
const quietWorker =
  'console.log=console.warn=console.error=console.debug=console.info=()=>{};\n';
for (const [src, dest] of [
  ['dist/browser.worker.global.js', 'worker.js'],
  ['wasm/soffice.js', 'soffice.js'],
  ['wasm/soffice.worker.js', 'soffice.worker.js'],
]) {
  writeFileSync(
    'public/pdfjs/office/' + dest,
    quietWorker + readFileSync('node_modules/' + office + src, 'utf8'),
  );
}
for (const pkg of [
  'parse5',
  'regenerator-runtime',
  'entities',
  'docx',
  'pptxgenjs',
  'fflate',
  'jszip',
  'image-size',
]) {
  for (const name of [
    'LICENSE',
    'LICENSE.md',
    'LICENSE.txt',
    'LICENSE.markdown',
  ])
    if (existsSync('node_modules/' + pkg + '/' + name))
      asset(pkg + '/' + name, 'licenses/' + pkg + '.txt');
}
for (const name of [
  'dist',
  'generated',
  'LICENSE',
  'LICENSE-APACHE',
  'java',
  'README.md',
]) {
  asset('@typfolio/verapdf-wasm/' + name, 'validation/' + name);
}
cpSync('scripts/validate-pdfa.mjs', 'public/pdfjs/validation/validate.mjs');

import { createHash } from 'node:crypto';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const validator = 'public/pdfjs/validation/generated/';
if (
  digest(readFileSync(validator + 'verapdf.wasm')) !==
    '0c2191d144e5de55e41b354f41b5b58dcb72be6f14017864369ab0bac29c483a' ||
  !existsSync(validator + 'THIRD_PARTY_NOTICES.md') ||
  !readdirSync(validator + 'licenses/oracle-graalvm').length
)
  throw Error(
    'Review the changed PDF/A validator and redistribution terms before shipping.',
  );

// Use only upstream browser assets. No native inference package or CUDA installer.
const ml = 'public/pdfjs/ml/';
mkdirSync(ml, { recursive: true });
cpSync('scripts/language-worker.mjs', ml + 'worker.mjs');
await Promise.all(
  Object.entries({
    'dist/transformers.min.js':
      'aa5002b70e789798da263f5f99c62bd3e8fcd0c119258a493c40c180648365fa',
    'dist/ort-wasm-simd-threaded.jsep.mjs':
      '08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9',
    'dist/ort-wasm-simd-threaded.jsep.wasm':
      'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39',
    LICENSE: 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
  }).map(async ([file, expected]) => {
    const dest =
      ml + (file === 'LICENSE' ? 'LICENSE.txt' : file.split('/').pop());
    if (existsSync(dest) && digest(readFileSync(dest)) === expected) return;
    const response = await fetch(
      'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/' + file,
      { signal: AbortSignal.timeout(90000) },
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!response.ok || digest(bytes) !== expected)
      throw Error('Unable to verify ' + file);
    writeFileSync(dest, bytes);
  }),
);

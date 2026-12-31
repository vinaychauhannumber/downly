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

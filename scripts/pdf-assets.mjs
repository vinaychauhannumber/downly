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
  cpSync('node_modules/' + src, 'public/pdfjs/' + dest);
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

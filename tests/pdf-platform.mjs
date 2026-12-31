import { origin, session } from './browser-target.mjs';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { unzipSync, strFromU8 } from 'fflate';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const root = process.env.PDF_TEST_DIR || 'bin/platform-test/';
await mkdir(root, { recursive: true });
for (const label of ['alpha', 'beta']) {
  const pdf = await PDFDocument.create();
  for (const n of [1, 2]) {
    const page = pdf.addPage([420, 550]);
    page.drawText(label + ' Invoice ' + n, { x: 30, y: 480, size: 24 });
    page.drawText('Gross amount', { x: 30, y: 430, size: 12 });
    page.drawText('150', { x: 220, y: 430, size: 12 });
    page.drawText('Delivery is free. Order ships Monday.', {
      x: 30,
      y: 400,
      size: 12,
    });
  }
  const bytes = Buffer.from(await pdf.save({ useObjectStreams: false }));
  await writeFile(root + label + '.pdf', bytes);
  await writeFile(
    root + 'broken.pdf',
    bytes.subarray(0, bytes.lastIndexOf('\nxref')),
  );
}
const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
const tests = process.argv.slice(2);
const routes = tests.length
  ? tests
  : 'merge-pdf split-pdf organize-pdf rotate-pdf crop-pdf compress-pdf repair-pdf pdf-to-word pdf-to-excel pdf-to-powerpoint pdf-to-jpg pdf-to-markdown watermark-pdf page-numbers protect-pdf unlock-pdf compare-pdf summarize-pdf pdf-workflow html-to-pdf jpg-to-pdf scan-to-pdf word-to-pdf powerpoint-to-pdf excel-to-pdf pdf-to-pdfa'.split(
      ' ',
    );
const sample = 'alpha.pdf',
  two = [sample, 'beta.pdf'];
const cases = {
  'merge-pdf': two,
  'compare-pdf': two,
  'pdf-workflow': two,
  'unlock-pdf': ['protect-pdf.pdf'],
  'repair-pdf': ['broken.pdf'],
  'word-to-pdf': ['pdf-to-word.docx'],
  'powerpoint-to-pdf': ['pdf-to-powerpoint.pptx'],
  'excel-to-pdf': ['pdf-to-excel.xlsx'],
};
const ctx = await session(b);
let failed = 0;
try {
  for (const route of routes) {
    const p = await ctx.newPage();
    const errors = [];
    const workerFailures = [];
    p.on('requestfailed', (r) => {
      if (
        new URL(r.url()).pathname === '/pdfjs/build/pdf.worker.min.mjs' &&
        r.failure()?.errorText === 'net::ERR_BLOCKED_BY_RESPONSE'
      )
        workerFailures.push(route);
      if (r.failure()?.errorText !== 'csp')
        console.warn(
          'Network failure',
          new URL(r.url()).pathname.slice(0, 70),
          r.failure()?.errorText,
        );
    });
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 180));
    });
    p.setDefaultTimeout(45000);
    try {
      await p.goto(origin + '/' + route);
      const main = p.locator('main');
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        'mobile overflow',
      );
      const upload = main.locator('input[type=file]').first();
      if (route === 'html-to-pdf')
        await main
          .locator('textarea')
          .fill('<h1>Invoice 150</h1><script>throw Error()</script>');
      else if (['jpg-to-pdf', 'scan-to-pdf'].includes(route)) {
        const buffer = await p.evaluate(() => {
          const c = document.createElement('canvas');
          c.width = 500;
          c.height = 720;
          const x = c.getContext('2d');
          x.fillRect(0, 0, 500, 720);
          x.fillStyle = 'white';
          x.fillRect(45, 40, 400, 640);
          x.fillStyle = 'black';
          x.font = '36px sans-serif';
          x.fillText('Downly', 80, 100);
          return c.toDataURL();
        });
        await upload.setInputFiles({
          name: 'test.png',
          mimeType: 'image/png',
          buffer: Buffer.from(buffer.split(',')[1], 'base64'),
        });
      } else
        await upload.setInputFiles(
          (cases[route] || [sample]).map((n) => root + n),
        );
      if (route !== 'html-to-pdf')
        await main
          .getByText(/ KB/)
          .first()
          .or(main.getByRole('alert'))
          .first()
          .waitFor();
      if (await main.getByRole('alert').count())
        throw Error(await main.getByRole('alert').innerText());
      if (route === 'crop-pdf') await main.getByLabel('left margin').fill('10');
      if (route === 'organize-pdf')
        await main.getByText('Duplicate', { exact: true }).first().click();
      if (route === 'merge-pdf') await main.getByLabel('Move later 1').click();
      for (const input of await main.locator('input[type=password]').all())
        await input.fill('ExamplePass2026');

      await main
        .locator('button')
        .filter({
          hasText:
            /^(Run workflow|Convert and validate|Merge PDF|Split PDF|Organize PDF|Rotate PDF|Crop PDF|Compress PDF|Repair PDF|PDF to .*|.* to PDF|Watermark PDF|Add Page Numbers|Protect PDF|Unlock PDF|Compare PDF|AI PDF Summarizer|Translate PDF)$/,
        })
        .first()
        .click();
      const download = main.locator('a[download]');
      await download
        .or(main.getByRole('alert'))
        .first()
        .waitFor({ timeout: 320000 });
      if (await main.getByRole('alert').count())
        throw Error(await main.getByRole('alert').innerText());
      const wait = p.waitForEvent('download');
      await download.click();
      const result = await wait;
      const ext = result.suggestedFilename().split('.').pop(),
        out = root + route + '.' + ext;
      await result.saveAs(out);
      const bytes = await readFile(out);
      assert(bytes.length > 0);
      if (ext === 'pdf') {
        const encrypted = ['protect-pdf', 'pdf-workflow'].includes(route);
        if (encrypted) await assert.rejects(PDFDocument.load(bytes));
        const doc = await getDocument({
          data: Uint8Array.from(bytes),
          password: encrypted ? 'ExamplePass2026' : undefined,
          useSystemFonts: true,
        }).promise;
        const first = await doc.getPage(1);
        const text = (await first.getTextContent()).items
          .map((x) => x.str)
          .join(' ');
        if (['word-to-pdf', 'excel-to-pdf'].includes(route))
          assert.match(text, /Invoice/);
        if (['powerpoint-to-pdf', 'pdf-to-pdfa'].includes(route))
          assert.equal(doc.numPages, 2);
        if (route === 'merge-pdf') {
          assert.equal(doc.numPages, 4);
          assert.match(text, /beta/);
        }
        if (route === 'organize-pdf') assert.equal(doc.numPages, 3);
        if (route === 'crop-pdf') assert.equal(first.view[0], 42);
        if (route === 'rotate-pdf') assert.equal(first.rotate, 90);
        if (route === 'watermark-pdf' || route === 'pdf-workflow')
          assert.match(text, /Draft/);
        if (route === 'page-numbers') assert.match(text, /Page 1 of 2/);
        if (['repair-pdf', 'unlock-pdf', 'protect-pdf'].includes(route))
          assert.match(text, /Invoice/);
        console.log('PDF', doc.numPages, text.slice(0, 38));
        await doc.loadingTask.destroy();
      } else if (['docx', 'xlsx', 'pptx', 'zip'].includes(ext)) {
        const zip = unzipSync(bytes);
        if (ext === 'docx')
          assert.match(strFromU8(zip['word/document.xml']), /Invoice/);
        if (ext === 'xlsx')
          assert.match(strFromU8(zip['xl/worksheets/sheet1.xml']), /150/);
        if (ext === 'pptx') assert(zip['ppt/slides/slide2.xml']);
        if (ext === 'zip') {
          assert.equal(Object.keys(zip).length, 2);
          for (const part of Object.values(zip))
            if (route === 'split-pdf')
              assert.equal((await PDFDocument.load(part)).getPageCount(), 1);
            else assert.equal(part[0], 255);
        }
      } else if (route === 'summarize-pdf') {
        assert.match(bytes.toString(), /\[p\. 1\]/);
        assert.match(bytes.toString(), /Invoice|Delivery|Gross amount|Monday/);
      } else assert.match(bytes.toString(), /Invoice/);
      assert.deepEqual(
        workerFailures,
        [],
        'PDF.js worker blocked by embedder policy',
      );
      console.log('PASS', route, bytes.length, errors.slice(0, 2));
    } catch (e) {
      console.log(
        'FAIL',
        route,
        e.message.slice(0, 210),
        errors.slice(0, 3),
        await p
          .locator('main [role=status]')
          .first()
          .textContent({ timeout: 150 })
          .catch(() => ''),
      );
      failed++;
    } finally {
      await p.close();
    }
  }
} finally {
  await b.close();
}
if (failed) process.exitCode = 1;

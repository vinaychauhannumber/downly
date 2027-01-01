import { origin, session } from './browser-target.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const p = await (
    await session(b, Number(process.env.TEST_WIDTH || 1280))
  ).newPage();
  const errors = [],
    assets = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (r.url().includes('/pdfjs/')) assets.push(r.url());
  });
  p.setDefaultTimeout(40000);
  await p.goto(origin, { waitUntil: 'domcontentloaded' });
  assert.equal(assets.length, 0);
  assert.equal(await p.locator('a[href="/merge-pdf"]:visible').count(), 1);
  const nav = p.locator('nav[aria-label=Main]');
  for (const width of [320, 390, 640, 768, 1280]) {
    await p.setViewportSize({ width, height: 900 });
    await p.goto(origin + '/pdf-tools');
    await p.evaluate(() => document.fonts.ready);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.SNAP && [390, 1280].includes(width))
      await p.screenshot({ path: 'bin/pdf-' + width + '.png' });
    const cards = p.locator('main h3');
    assert.equal(await cards.count(), 32);
    await p.getByRole('searchbox').fill('merge');
    assert.equal(await cards.count(), 1);
    await p.getByRole('searchbox').clear();
    await p.getByRole('button', { name: 'PDF Security', exact: true }).click();
    assert.equal(await cards.count(), 5);
    if (width < 640) await nav.getByLabel('Open navigation').click();
    await nav.getByRole('button', { name: 'PDF tool categories' }).click();
    assert.equal(
      await nav.locator('[id$="-tools"]:visible a:visible').count(),
      33,
    );
    await nav.getByRole('link',{name:'Edit PDF',exact:true}).click();
    await p.getByText('Upload PDF File').waitFor();
    console.log('Navigation passed', width);
  }
  assert.deepEqual(errors, []);
  await p.setViewportSize({
    width: Number(process.env.TEST_WIDTH || 1280),
    height: 860,
  });
  for (const slug of ['sign-pdf', 'pdf-forms', 'redact-pdf', 'ocr-pdf']) {
    await p.goto(origin + '/' + slug);
    const pdf = await PDFDocument.create();
    pdf.addPage([400, 550]).drawText('Review', { x: 20, y: 480 });
    await p
      .locator('main input[type=file]')
      .first()
      .setInputFiles({
        name: 'check.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from(await pdf.save()),
      });
    await p.getByText('Apply Changes').waitFor();
    if (slug === 'sign-pdf') {
      await p.locator('dialog').getByText('Type', { exact: true }).click();
      await p.getByPlaceholder('Your name').fill('Downly Test');
      await p.getByText('Insert signature').click();
      await p.getByText('Apply Changes').click();
      const wait = p.waitForEvent('download');
      await p.getByText('Download PDF').click();
      const file = await wait;
      const doc = await PDFDocument.load(await readFile(await file.path()));
      assert(doc.getPage(0).node.Resources().toString().includes('XObject'));
    } else if (slug === 'ocr-pdf')
      await p.getByRole('button', { name: 'OCR page', exact: true }).waitFor();
    else
      assert.equal(
        await p
          .getByRole('button', {
            name: slug === 'pdf-forms' ? 'Forms' : 'Redact',
            exact: true,
          })
          .getAttribute('aria-pressed'),
        'true',
      );
    console.log('Editor mode', slug);
  }
  for (const slug of ['unlock-pdf', 'merge-pdf']) {
    await p.goto(origin + '/' + slug);
    await p
      .locator('main input[type=file]')
      .first()
      .setInputFiles(
        (process.env.PDF_TEST_DIR || 'bin/platform-test/') + 'protect-pdf.pdf',
      );
    if (slug === 'unlock-pdf') {
      await p.locator('main input[type=password]').fill('incorrect');
      await p.getByRole('button', { name: 'Unlock PDF' }).click();
    }
    await p.locator('main [role=alert]').waitFor();
    assert.equal(await p.locator('a[download]').count(), 0);
    console.log('Password rejection', slug);
  }
  await p.goto(origin + '/html-to-pdf');
  await p.locator('input[type=url]').fill('http://127.0.0.1:3196');
  await p.getByRole('button', { name: 'HTML to PDF' }).click();
  await p.locator('main [role=alert]').waitFor();
  assert.equal(await p.locator('a[download]').count(), 0);
  console.log('URL rejection passed');
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}

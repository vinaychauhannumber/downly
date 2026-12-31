import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { origin, session } from './browser-target.mjs';

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const ctx = await session(browser);
  for (const [slug, label] of [
    ['pdf-editor', 'Upload PDF File'],
    ['merge-pdf', 'Select File'],
  ]) {
    const page = await ctx.newPage();
    const scripts = Promise.withResolvers();
    await page.route('**/_next/static/**/*.js', async (route) => {
      await scripts.promise;
      await route.continue();
    });
    await page.goto(origin + '/' + slug, { waitUntil: 'domcontentloaded' });
    const upload = page.getByRole('button', { name: label, exact: true });
    try {
      assert(
        await upload.isDisabled(),
        slug + ' offered upload before hydration',
      );
    } finally {
      scripts.resolve();
    }
    const chooser = page.waitForEvent('filechooser');
    await upload.click();
    assert.equal((await chooser).isMultiple(), slug === 'merge-pdf');
    console.log('Upload after delayed scripts', slug);
    await page.close();
  }
  // Simulate one interrupted engine download without modifying the Office input.
  const page = await ctx.newPage();
  let attempts = 0;
  await page.route('**/pdfjs/office/soffice.wasm.bin*', async (route) => {
    if (++attempts === 1) await route.abort('failed');
    else await route.continue();
  });
  await page.goto(origin + '/word-to-pdf');
  const main = page.locator('main');
  await main
    .locator('input[type=file]')
    .first()
    .setInputFiles(
      (process.env.PDF_TEST_DIR || 'bin/platform-test/') + 'pdf-to-word.docx',
    );
  await main.getByText(/ KB/).first().waitFor();
  await main.getByRole('button', { name: 'Word to PDF', exact: true }).click();
  const alert = main.getByRole('alert');
  await main
    .locator('a[download]')
    .or(alert)
    .first()
    .waitFor({ timeout: 310000 });
  assert.equal(await alert.count(), 0);
  assert.equal(attempts, 2);
  console.log('Recovered an interrupted Office asset download');
} finally {
  await browser.close();
}

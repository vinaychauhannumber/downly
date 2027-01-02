import { origin, session } from './browser-target.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
const doc = await PDFDocument.create();
doc.addPage();
const buffer = Buffer.from(await doc.save());
try {
  for (const width of [320, 390, 640, 768, 1280]) {
    const ctx = await session(browser, width);
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.shifts = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.shifts += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
      if (location.pathname === '/')
        localStorage.setItem(
          'downly_download_history_v1',
          JSON.stringify(
            [1, 2, 3].map((id) => ({
              id: String(id),
              title: 'Documentary ' + id + 'x'.repeat(100),
              quality: '720p',
              format: 'mp4',
              url: 'https://www.instagram.com/reel/Example_1/',
              timestamp: Date.now(),
            })),
          ),
        );
    });
    await p.goto(origin);
    const history = p.getByRole('region', { name: 'Recent downloads' });
    await history.locator('li').first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(350);
    const cls = await p.evaluate(() => window.shifts);
    console.log(width, 'history CLS', cls);
    assert(cls < 0.05);
    if (width >= 640) {
      const logo = await p.locator('nav > a').first().boundingBox();
      const links = await p.locator('nav > div:visible').first().boundingBox();
      assert(logo.x + logo.width < links.x, 'header overlap at ' + width);
      assert(links.x + links.width <= width, 'header clipped at ' + width);
    }
    if (process.env.UI_CAPTURES)
      await p.screenshot({ path: process.env.UI_CAPTURES + width + '.png' });
    await history.getByLabel('Show all downloads').click();
    assert.equal(await history.locator('li').count(), 3);
    await history.getByTitle('Remove from history').first().click();
    assert.equal(await history.locator('li').count(), 2);
    await p.evaluate(() => {
      const original = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function () {
        Storage.prototype.removeItem = original;
        throw Error('Storage unavailable');
      };
    });
    await history.getByLabel('Clear history').click();
    await history.getByRole('alert').waitFor();
    assert.equal(await history.locator('li').count(), 2);
    await history.getByLabel('Clear history').click();
    await history.getByText('No recent downloads').waitFor();
    const request = Promise.withResolvers();
    await p.route('**/api/analyze', async (route) => {
      await request.promise;
      await route.fulfill({
        status: 503,
        json: { error: 'provider_block', message: 'Media unavailable.' },
      });
    });
    await p
      .getByPlaceholder('Paste video link')
      .fill('https://www.instagram.com/reel/Example_1/');
    const submit = p.locator('#downloader button[type=submit]');
    const before = await submit.boundingBox();
    await submit.click();
    await p.locator('#downloader .skeleton').first().waitFor();
    assert.equal((await submit.boundingBox()).width, before.width);
    request.resolve();
    await p.locator('#downloader [role=alert]').waitFor();
    assert.equal(await p.locator('#downloader .skeleton').count(), 0);
    await p.route('**/api/analyze', (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            id: 'example',
            url: 'https://www.instagram.com/reel/Example_1/',
            platform: 'instagram',
            title: 'Long title ' + 'x'.repeat(200),
            author: 'y'.repeat(150),
            thumbnail: '/favicon.ico',
            formats: [{ quality: '720p', type: 'mp4', label: '720p' }],
          },
        },
      }),
    );
    await p.route('**/api/download', (route) =>
      route.fulfill({ json: { success: true, jobId: 'example' } }),
    );
    let complete = false;
    await p.route('**/api/download/status/example', (route) =>
      route.fulfill({
        json: {
          success: true,
          job: {
            jobId: 'example',
            status: complete ? 'completed' : 'transcoding',
            progress: complete ? 100 : 63,
            stage: 'Converting media',
            fileName: 'a'.repeat(200) + '.mp4',
            downloadUrl: '/example.mp4',
          },
        },
      }),
    );
    await submit.click();
    await p.getByRole('button', { name: 'Download MP4 (720p)' }).click();
    const bar = p.getByRole('progressbar', { name: 'Media preparation' });
    await p.locator('[aria-valuenow="63"]').waitFor();
    assert.equal(
      await bar.locator(':scope > div').evaluate((el) => el.style.width),
      '63%',
    );
    complete = true;
    await p.getByText('Your Media is Ready!').waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.goto(origin + '/pdf-tools');
    assert.equal(
      await p
        .locator('main')
        .evaluate((el) => getComputedStyle(el).animationName),
      'none',
    );
    const search = p.getByLabel('Search PDF tools');
    await search.fill('zzznoresults');
    await p.getByRole('button', { name: 'Show all tools' }).click();
    assert.equal(await p.locator('main h3').count(), 32);
    assert(await search.evaluate((el) => document.activeElement === el));
    await p.goto(origin + '/merge-pdf');
    await p
      .locator('main button:enabled')
      .filter({ hasText: 'Select File' })
      .waitFor();
    const input = p.locator('main input[type=file]').first();
    const pause = Promise.withResolvers();
    await p.route('**/_next/static/**/*.js', async (route) => {
      await pause.promise;
      await route.continue();
    });
    await input.setInputFiles({
      name: 'selected.pdf',
      mimeType: 'application/pdf',
      buffer,
    });
    await p.getByLabel('Selected files').getByText('selected.pdf').waitFor();
    await p.getByRole('button', { name: 'Cancel', exact: true }).click();
    pause.resolve();
    await p
      .getByRole('alert')
      .filter({ hasText: /cancel/i })
      .waitFor();
    assert.equal(await p.getByLabel('Selected files').count(), 0);
    await input.setInputFiles({
      name: 'accepted.pdf',
      mimeType: 'application/pdf',
      buffer,
    });
    await p.getByRole('button', { name: 'Add files' }).waitFor();
    await input.setInputFiles({
      name: 'invalid.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('invalid'),
    });
    await p.locator('main [role=alert]').waitFor();
    await p.getByRole('button', { name: 'Add files' }).waitFor();
    assert.deepEqual(errors, []);
    await ctx.close();
  }
} finally {
  await browser.close();
}

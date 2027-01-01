import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { origin } from './browser-target.mjs';

const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const xml = await (await page.request.get(origin + '/sitemap.xml')).text();
  const paths = Array.from(
    xml.matchAll(/<loc>([^<]+)<\/loc>/g),
    (m) => new URL(m[1]).pathname,
  );
  assert(paths.length > 0);
  for (const path of paths) {
    await page.goto(origin + path, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 0) errors.push([path, width, overflow]);
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    'Checked layout and runtime errors on',
    paths.length,
    'routes at 320, 390, 768 and 1280px',
  );
} finally {
  await browser.close();
}

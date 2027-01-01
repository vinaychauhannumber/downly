import { origin, session } from './browser-target.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

// Run against a production build with next start.
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const page = await (
    await session(browser, Number(process.env.TEST_WIDTH || 1280))
  ).newPage();
  const scripts = Promise.withResolvers();
  await page.route('**/_next/static/**/*.js', async (route) => {
    await scripts.promise;
    await route.continue();
  });
  await page.goto(origin, {
    waitUntil: 'domcontentloaded',
  });
  const input = page.getByPlaceholder('Paste video link');
  let analyses = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/analyze') analyses++;
  });
  await input.fill('invalid-link');
  scripts.resolve();
  await page.locator('#downloader button[type=submit]:enabled').click();
  await page.locator('#downloader [role=alert]').waitFor();
  assert.equal(analyses, 0);
  await page.getByLabel('Clear link').click();
  assert.equal(await input.inputValue(), '');
  await page.locator('#downloader [role=alert]').waitFor({ state: 'hidden' });
  await page.route('**/api/analyze', route => route.fulfill({
    status: 503, json: { error: 'provider_block', message: 'YouTube is unavailable.' },
  }));
  await input.fill('https://youtu.be/AbCdef12345');
  await page.getByRole('button', { name: 'Try server instead' }).click();
  const studio = page.getByRole('link', { name: 'YouTube Studio', exact: true });
  assert.equal(await studio.getAttribute('href'), 'https://studio.youtube.com/');
  await input.fill('https://instagram.com/reel/Example_1/');
  await studio.waitFor({ state: 'hidden' });
  console.log('Early paste, validation and clear passed');
} finally {
  await browser.close();
}

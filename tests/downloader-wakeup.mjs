import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { origin, device } from './browser-target.mjs';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage(device(width));
    await page.clock.install();
    let analyses = 0;
    let checks = 0;
    await page.route('**/api/analyze', route => ++analyses < 3
      ? route.fulfill({ status: 429, contentType: 'text/html', body: '<p>Busy</p>' })
      : route.fulfill({ status: 422, json: { error: 'unavailable', message: 'Test source unavailable' } }));
    await page.route('**/api/health', route => {
      checks++;
      return route.fulfill({ json: { success: true, service: 'downly', status: 'reachable' } });
    });
    await page.goto(origin);
    const field = page.getByPlaceholder('Paste video link');
    const url = 'https://www.instagram.com/reel/Example_1/';
    await field.fill(url);
    const submit = page.locator('#downloader button[type=submit]');
    await submit.click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.clock.fastForward(61000);
    assert.equal(checks, 0);
    assert.equal(await field.inputValue(), url);
    await submit.click();
    await page.getByText(/Waiting for the media server/).waitFor();
    await page.clock.fastForward(31000);
    await page.getByText('Test source unavailable').waitFor();
    assert.equal(analyses, 3);
    assert.equal(checks, 1);
    assert.equal(await field.inputValue(), url);
    console.log('PASS wake-up recovery and cancellation', width);
    await page.close();
  }
} finally {
  await browser.close();
}

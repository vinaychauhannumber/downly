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
    status: 503, headers:{'Retry-After':'60'}, json: { error: 'rate_limit', message: 'Rate limited' },
  }));
  await input.fill('https://youtu.be/AbCdef12345');
  await page.getByRole('button', { name: 'Try server instead' }).click();
  const studio = page.getByRole('link', { name: 'YouTube Studio', exact: true });
  assert.equal(await studio.getAttribute('href'), 'https://studio.youtube.com/');
  const server = page.getByRole('button',{name:'Try server instead'});
  await page.getByText(/Server retry available/).waitFor();
  assert(await server.isDisabled());
  const submit = page.getByRole('button', {name:'Continue',exact:true});
  assert(await submit.isEnabled());
  const reel='https://www.instagram.com/reel/Example_1/';
  await input.fill(reel);
  await studio.waitFor({ state: 'hidden' });
  await page.route('**/api/analyze', route=>route.fulfill({json:{
    success:true,data:{id:'Example_1',platform:'instagram',title:'Test clip',url:reel,
      thumbnail:'/favicon.svg',author:'Test',duration:10,durationFormatted:'0:10',
      formats:[{type:'mp4',quality:'720p',label:'720 × 1280'}]}
  }}));
  const jobId='abcdef01-1234-4123-8123-abcdef012345';
  await page.route('**/api/download',route=>route.fulfill({json:{success:true,jobId}}));
  await page.route('**/api/download/status/*',route=>route.fulfill({json:{
    success:true,job:{jobId,status:'transcoding',stage:'Checking playback',progress:90}
  }}));
  await submit.click();
  await page.getByRole('button',{name:/Download MP4/}).click();
  const progress=page.locator('[role=progressbar][aria-valuenow="90"]');
  await progress.waitFor();
  assert.equal(await progress.locator('div').first().evaluate(el=>el.style.width),'90%');
  await input.fill('https://youtu.be/AbCdef12345');
  await progress.waitFor({state:'hidden'});
  assert.equal(await page.getByText('Test clip').count(),0);
  assert(await server.isDisabled());
  console.log('Early paste, link changes, progress and platform-specific cooldown passed');
} finally {
  await browser.close();
}

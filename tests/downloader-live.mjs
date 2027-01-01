import { chromium } from 'playwright';
import { origin, session } from './browser-target.mjs';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import ffmpeg from '@ffmpeg-installer/ffmpeg';

if (!process.env.TEST_VIDEO_URL)
  throw Error('Provide a permitted test video in TEST_VIDEO_URL.');
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const ctx = await session(browser);
  const p = await ctx.newPage();
  p.on('response', (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith('/api/'))
      console.log(path.split('/').slice(0, 3).join('/'), r.status());
  });
  await p.goto(origin);
  const root = p.locator('#downloader');
  await p.getByPlaceholder('Paste video link').fill(process.env.TEST_VIDEO_URL);
  const server = root.getByRole('button', { name: 'Try server instead' });
  if (await server.count()) await server.click();
  else await root.locator('button[type=submit]:enabled').click();
  async function ready(target) {
    const error = root
      .getByRole('alert')
      .or(p.getByText('Processing Failed', { exact: true }));
    await target.or(error).first().waitFor({ timeout: 140000 });
    if (await error.count()) throw Error(await error.first().innerText());
  }
  const button = p.getByRole('button', { name: /Download MP4/ });
  await ready(button);
  console.log('Analyzed', await button.innerText());
  await button.click();
  const file = p.locator('a[download][href^="/api/download/file/"]');
  await ready(file);
  const event = p.waitForEvent('download');
  await file.click();
  const path = await (await event).path();
  const data = await readFile(path);
  assert.equal(data.toString('ascii', 4, 8), 'ftyp');
  execFileSync(ffmpeg.path, [
    '-v',
    'error',
    '-xerror',
    '-i',
    path,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0',
    '-f',
    'null',
    '-',
  ]);
  console.log('MP4 decoded', data.length);
} finally {
  await browser.close();
}

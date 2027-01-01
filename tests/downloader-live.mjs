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
  let stage;
  p.on('response', async (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith('/api/download/status/') && r.ok()) {
      const data=await r.json().catch(()=>null);
      if (data?.job && stage !== data.job.status) {
        stage=data.job.status;
        console.log('Job',stage,data.job.progress, data.job.error || '');
      }
      return;
    }
    if (path.startsWith('/api/'))
      console.log(path.split('/').slice(0, 3).join('/'), r.status());
  });
  await p.goto(origin);
  const root = p.locator('#downloader');
  await p.getByPlaceholder('Paste video link').fill(process.env.TEST_VIDEO_URL);
  const server = root.getByRole('button', { name: 'Try server instead' });
  // Wait for React to identify the site. Counting immediately after a paste
  // can submit the Commons search instead of exercising server extraction.
  if (/^(?:www\.|m\.)?(?:youtube\.com|youtu\.be)$/.test(new URL(process.env.TEST_VIDEO_URL).hostname)) await server.click();
  else await root.locator('button[type=submit]:enabled').click();
  async function ready(target) {
    const error = root
      .getByRole('alert')
      .or(p.getByText('Processing Failed', { exact: true }));
    await target.or(error).first().waitFor({ timeout: 420000 });
    if (await error.count()) throw Error(await error.first().evaluate(el=>el.getAttribute('role')==='alert'?el.innerText:el.parentElement.innerText));
  }
  if(process.env.TEST_QUALITY){
    const option=p.getByRole('button',{name:new RegExp(process.env.TEST_QUALITY,'i')}).filter({hasNotText:'Download MP4'}).first();
    await ready(option);
    await option.click();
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

import { chromium } from 'playwright';
import { device } from './browser-target.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';

const url = process.env.TEST_VIDEO_URL;
assert(url, 'Set a permitted public test video');
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:3199';
assert(['http://127.0.0.1:3199','https://downly.co.uk'].includes(origin));
const zip = await (await fetch(origin + '/downly-companion.zip')).arrayBuffer();
const files = unzipSync(new Uint8Array(zip));
const expected = unzipSync(readFileSync('public/downly-companion.zip'));
const dir = mkdtempSync(join(tmpdir(), 'paired-media-'));
for (const name of ['downly.cjs', 'service.cjs']) {
  assert.deepEqual(files[name], expected[name]);
  writeFileSync(join(dir, name), files[name]);
}
const child = spawn(process.execPath, ['downly.cjs'], { cwd: dir, env: {
  PATH: process.env.PATH, HOME: process.env.HOME, FFMPEG_PATH: ffmpeg.path,
  DOWNLY_TEST_LOCAL: origin.startsWith('http:') ? '1' : '0',
}, stdio: ['ignore','pipe','inherit'] });
const chrome = await chromium.launch({ channel: 'chrome' });
try {
  const [line] = await once(child.stdout, 'data');
  const link = line.toString().match(/http:\/\/127\.0\.0\.1:\d+\/#\w+/)[0];
  const h = await chrome.newPage();
  h.on('pageerror', err => console.error(err.message));
  await h.goto(link);
  await h.locator('#begin').click();
  assert.equal((await fetch(new URL('/save',link), { method:'POST', body:'{}' })).status,403);
  for (const width of [1280,390]) {
    const viewer = await chromium.launch({channel:'chrome'});
    const p = await viewer.newPage(device(width));
    try {
      p.on('pageerror', err => console.error(err.message));
      const api = [];
      p.on('request', r => { if (new URL(r.url()).pathname.startsWith('/api/')) api.push(new URL(r.url()).pathname); });
      await p.goto(origin);
      await p.getByPlaceholder('Paste video link').fill(url);
      await p.getByText('Use my computer',{exact:true}).click();
      const pair = async () => {
        await h.locator('#code').filter({ hasText: /[0-9a-f]{4}/ }).waitFor({timeout:85000});
        await p.getByLabel('Companion code').fill(await h.locator('#code').textContent());
        await p.getByRole('button',{name:'Pair and request MP4'}).click();
        await h.locator('#approve').waitFor({timeout:30000});
        assert.equal(await h.locator('#source').textContent(),url);
      };
      if (width === 1280) {
        await pair();
        await h.locator('#decline').click();
        await p.getByText('Request declined.').waitFor();
        await h.locator('#again').click();
        console.log('Decline and unauthenticated access checks passed');
      }
      await pair();
      assert(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      await h.locator('#approve').click();
      const save = p.getByRole('link',{name:'Save MP4'});
      await save.waitFor({timeout:160000});
      const event = p.waitForEvent('download');
      await save.click();
      const file = await (await event).path();
      const bytes = readFileSync(file);
      assert.equal(bytes.toString('ascii',4,8),'ftyp');
      execFileSync(ffmpeg.path,['-v','error','-xerror','-i',file,'-map','0:v:0','-map','0:a:0','-f','null','-']);
      assert(api.length && api.every(path=>path === '/api/pair'));
      console.log('PASS',width,bytes.length,'complete MP4 decoded, audio and video');
    } catch (error) {
      console.log('Host:',await h.locator('#status').textContent(),'Viewer:',await p.locator('#downloader details [role=status]').allTextContents());
      throw error;
    } finally { await viewer.close(); }
    if(width===1280) await h.locator('#again').click();
  }
} finally {
  child.kill();
  await chrome.close();
  rmSync(dir,{recursive:true,force:true});
}

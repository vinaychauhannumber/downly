// Exercise the production Next routes with no external media or live credentials.
import { chromium } from 'playwright';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { strict as assert } from 'node:assert';
import ffmpeg from '@ffmpeg-installer/ffmpeg';

const dir = mkdtempSync(join(tmpdir(), 'downly-guard-'));
const port = 32189;
const origin = 'http://127.0.0.1:' + port;
let server, browser;
try {
  const fake = join(dir, 'extractor');
  const fixture = {
    title: 'Test clip',
    duration: 1,
    formats: [
      {
        format_id: '1',
        ext: 'mp4',
        width: 96,
        height: 64,
        vcodec: 'avc1',
        acodec: 'aac',
      },
    ],
  };
  writeFileSync(
    fake,
    `#!/usr/bin/env node
const args=process.argv.slice(2);
if(args.includes('--dump-single-json')) console.log(${JSON.stringify(JSON.stringify(fixture))});
else require('node:fs').copyFileSync(__dirname+'/clip.mp4',args[args.indexOf('-o')+1].replace('%(ext)s','mp4'));
`,
    { mode: 0o700 },
  );
  execFileSync(ffmpeg.path, [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=96x64',
    '-f',
    'lavfi',
    '-i',
    'anullsrc',
    '-t',
    '1',
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    join(dir, 'clip.mp4'),
  ]);
  server = spawn(
    process.execPath,
    [
      'node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      String(port),
    ],
    {
      env: {
        PATH: process.env.PATH,
        TEMP_DIR: dir,
        YTDLP_PATH: fake,
        FFMPEG_PATH: ffmpeg.path,
        NODE_ENV: 'production',
      },
      stdio: 'inherit',
    },
  );
  for (let i = 0; i < 80; i++) {
    await sleep(150);
    assert.equal(server.exitCode, null);
    if (
      await fetch(origin + '/api/health')
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
  }
  browser = await chromium.launch({ channel: 'chrome' });
  const owner = await browser.newPage();
  const stranger = await browser.newPage();
  for (const p of [owner, stranger]) await p.goto(origin);
  const start = () =>
    owner.evaluate(async () => {
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: 'https://www.instagram.com/reel/Example_1/',
          format: 'mp4',
          quality: '360p',
        }),
      });
      return response.json();
    });
  const [job, second] = await Promise.all([start(), start()]);
  assert(job.success && second.success && job.jobId !== second.jobId);
  assert.deepEqual(Object.keys(job).sort(), [
    'jobId',
    'status',
    'statusUrl',
    'success',
  ]);
  const cookies = await owner.context().cookies();
  const cookie = cookies.find((c) => c.name === '__Host-downly-' + job.jobId);
  assert(
    cookie?.secure &&
      cookie.httpOnly &&
      cookie.sameSite === 'Strict' &&
      cookie.path === '/',
  );
  assert(!(await owner.evaluate(() => document.cookie)).includes('downly-'));
  const file = '/api/download/file/' + job.jobId;
  const status = (p, path) =>
    p.evaluate(async (target) => (await fetch(target)).status, path);
  assert.equal(await status(owner, second.statusUrl), 200);
  assert.equal(await status(stranger, job.statusUrl), 404);
  const forged = { headers: { Cookie: cookie.name + '=' + '0'.repeat(64) } };
  assert.equal((await fetch(origin + job.statusUrl, forged)).status, 404);
  for (let i = 0; i < 60; i++) {
    const result = await owner.evaluate(
      async (target) => (await fetch(target)).json(),
      job.statusUrl,
    );
    assert(!JSON.stringify(result).includes('ownerHash'));
    assert(result.success);
    assert.notEqual(result.job.status, 'failed', result.job.error);
    if (result.job.status === 'completed') break;
    await sleep(250);
  }
  assert.equal(await status(stranger, file), 404);
  const range = await owner.evaluate(async (target) => {
    const r = await fetch(target, { headers: { Range: 'bytes=4-7' } });
    return [r.status, await r.text()];
  }, file);
  assert.deepEqual(range, [206, 'ftyp']);
  await owner.context().clearCookies();
  assert.equal(await status(owner, file), 404);
  console.log(
    'Owner, missing and forged cookies, concurrent jobs, byte ranges and cookie removal passed',
  );
} finally {
  await browser?.close();
  if (server && server.exitCode === null) {
    const exited = once(server, 'exit');
    server.kill('SIGTERM');
    await exited;
  }
  rmSync(dir, { force: true, recursive: true });
}

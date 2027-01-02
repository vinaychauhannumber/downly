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
let output = '';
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
        RENDER_GIT_COMMIT: 'a'.repeat(40),
        YTDLP_PATH: fake,
        FFMPEG_PATH: ffmpeg.path,
        NODE_ENV: 'production',
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  server.stdout.setEncoding('utf8').on('data', (chunk) => {
    output += chunk;
  });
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
  const secret = 'sensitive-fixture';
  const health = await fetch(origin + '/api/health?query=' + secret, {
    headers: { Cookie: 'private=' + secret, 'X-Trace-Id': secret },
  });
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('x-downly-release'), 'a'.repeat(40));
  assert.match(health.headers.get('x-trace-id'), /^[0-9a-f]{32}$/);
  const burst = await Promise.all(
    Array.from({ length: 32 }, async () => {
      const response = await fetch(origin + '/api/health', {
        signal: AbortSignal.timeout(10000),
      });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).status, 'reachable');
      return response.headers.get('x-trace-id');
    }),
  );
  assert.equal(new Set(burst).size, 32);
  const post = (route, body) =>
    fetch(origin + '/api/' + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  assert.equal(
    (
      await post('pair', {
        action: 'offer',
        code: 'a'.repeat(24),
        owner: 'b'.repeat(24),
        sdp: 'v=0 ' + secret,
      })
    ).status,
    200,
  );
  assert.equal((await post('analyze', { url: secret })).status, 400);
  const analysis = await post('analyze', {
    url: 'https://www.instagram.com/reel/Example_1/',
  });
  assert.equal(analysis.status, 200);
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
  await sleep(100);
  const records = output
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line));
  const requests = records.filter((r) => r.event === 'api_request');
  assert.equal(new Set(requests.map((r) => r.route)).size, 6);
  assert(
    requests.every((r) => r.p95Ms >= 0 && r.samples > 0 && r.durationMs >= 0),
  );
  const checks = requests.filter((r) => r.route === '/api/health');
  assert.equal(checks.length, 34);
  const times = checks.map((r) => r.durationMs).sort((a, b) => a - b);
  const last = checks.at(-1);
  assert.equal(last.samples, checks.length);
  assert.equal(last.p95Ms, times[Math.ceil(times.length * 0.95) - 1]);
  console.log('Local health sample count and p95 ms', last.samples, last.p95Ms);
  const parent = requests.find(
    (r) => r.traceId === analysis.headers.get('x-trace-id'),
  );
  assert(
    records.some(
      (r) =>
        r.operation === 'metadata' &&
        r.parentSpanId === parent.spanId &&
        r.traceId === parent.traceId,
    ),
  );
  const starts = requests.filter(
    (r) => r.route === '/api/download' && r.status === 200,
  );
  assert.equal(starts.length, 2);
  for (const request of starts) {
    assert(
      records.some(
        (r) =>
          r.operation === 'process' &&
          r.parentSpanId === request.spanId &&
          r.traceId === request.traceId,
      ),
    );
  }
  for (const privateValue of [
    secret,
    job.jobId,
    second.jobId,
    cookie.value,
    'Example_1',
    'Test clip',
  ])
    assert(!output.includes(privateValue));
  console.log(
    'Six API routes, redacted JSON, p95 and parent/child spans passed',
  );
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

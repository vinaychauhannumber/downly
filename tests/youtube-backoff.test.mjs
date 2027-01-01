import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('YouTube shares lookups, backs off consecutive throttles and resets after recovery', { skip: process.platform === 'win32' }, async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'backoff-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = path.join(dir, 'extractor');
  const calls = path.join(dir, 'calls');
  process.env.YTDLP_PATH = bin;
  const { inspectMedia, MediaBusyError } = await import('../.test-build/media-engine.js');
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const url = 'https://youtu.be/AbCdef12345';
  const other = 'https://youtu.be/AbCdef12346';
  const fail = () => writeFileSync(bin, `#!/usr/bin/env node
    require('node:fs').appendFileSync(${JSON.stringify(calls)}, 'x');
    console.error('HTTP Error 429');
    process.exitCode = 1;`, { mode: 0o700 });
  fail();
  const first = inspectMedia(url);
  const duplicate = inspectMedia(url);
  await assert.rejects(inspectMedia(other), MediaBusyError);
  await Promise.all([first, duplicate].map(p => assert.rejects(p, { retryAfter: 120 })));
  await assert.rejects(inspectMedia(other), { retryAfter: 120 });
  assert.equal(readFileSync(calls, 'utf8'), 'x');
  let previous = 120;
  for (const delay of [240, 480, 960, 1920, 3600, 3600]) {
    now += previous * 1000;
    previous = delay;
    await assert.rejects(inspectMedia(url), { retryAfter: delay });
  }
  now += 3600000;
  writeFileSync(bin, `#!/usr/bin/env node
    console.log(JSON.stringify({formats:[{format_id:"1",width:360,height:640,vcodec:"avc1",acodec:"aac",ext:"mp4"}]}));`);
  await inspectMedia(url);
  fail();
  await assert.rejects(inspectMedia(other), { retryAfter: 120 });
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('retry transient metadata once, never replay rate limits or a long Retry-After', { skip: process.platform === 'win32' }, async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'source-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = path.join(dir, 'extractor');
  const calls = path.join(dir, 'calls');
  process.env.YTDLP_PATH = bin;
  const { inspectMedia } = await import('../.test-build/media-engine.js');
  for (const [text, category, count, hint] of [
    ['HTTP Error 503\nRetry-After: 120', 'server_failure', 1, 120],
    ['Connection reset', 'network_failure', 2, undefined],
    ['Sign in to view', 'source_restricted', 1, undefined],
    ['WARNING: [youtube] HTTP Error 429\nRetry-After: 180\nERROR: [youtube] Failed to extract any player response', 'rate_limit', 1, 180],
  ]) {
    writeFileSync(calls, '');
    writeFileSync(bin, `#!/usr/bin/env node
      require("node:fs").appendFileSync(${JSON.stringify(calls)}, "x");
      console.error(${JSON.stringify(text)});
      process.exitCode = 1;`, { mode: 0o700 });
    await assert.rejects(inspectMedia('https://youtu.be/AbCdef12345'), e =>
      e.category === category && e.retryAfter === hint);
    assert.equal(readFileSync(calls, 'utf8').length, count);
  }
  await assert.rejects(inspectMedia('https://youtube.com/shorts/AbCdef12345'), e =>
    e.category === 'rate_limit' && e.retryAfter > 0);
  assert.equal(readFileSync(calls, 'utf8'), 'x');
  writeFileSync(bin, `#!/usr/bin/env node
    require("node:fs").appendFileSync(${JSON.stringify(calls)}, "i");
    console.log(JSON.stringify({formats:[{format_id:"1",width:360,height:640,vcodec:"avc1",acodec:"aac",ext:"mp4"}]}));`);
  const reel = 'https://www.instagram.com/reel/Example_1/';
  await Promise.all([inspectMedia(reel), inspectMedia(reel + '?utm_source=test')]);
  await inspectMedia(reel);
  assert.equal(readFileSync(calls, 'utf8'), 'xi');
});

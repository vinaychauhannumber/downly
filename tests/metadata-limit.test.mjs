import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
test('bounded metadata accepts large responses but rejects oversize responses', { skip: process.platform === 'win32', timeout: 30000 }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'downly-metadata-'));
  try {
    for (const [size, accepted] of [[9 * 1024 * 1024, true], [17 * 1024 * 1024, false]]) {
      const bin = path.join(dir, 'yt-dlp');
      writeFileSync(bin, `#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify({title:'fixture',padding:'x'.repeat(${size}),formats:[{format_id:'1',width:640,height:360,vcodec:'avc1',acodec:'mp4a',ext:'mp4'}]}));\n`, { mode: 0o755 });
      const code = `require('./.test-build/media-engine.js').inspectMedia('https://www.youtube.com/watch?v=abcdefghijk').then(() => process.exit(${accepted ? 0 : 1}), e => { if (!${accepted} && /metadata exceeds/.test(e.message)) process.exit(0); console.error(e.message); process.exit(1); });`;
      const child = spawnSync(process.execPath, ['-e', code], { env: { ...process.env, YTDLP_PATH: bin }, encoding: 'utf8', timeout: 20000 });
      assert.equal(child.status, 0, child.stderr);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

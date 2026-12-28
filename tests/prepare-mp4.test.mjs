import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';

test('compatible synthetic 1080p media avoids transcoding with adjacent probe', { skip: process.platform === 'win32', timeout: 60000 }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'downly-test-'));
  try {
    const ffmpeg = createRequire(import.meta.url)('@ffmpeg-installer/ffmpeg').path;
    const siblingFfmpeg = path.join(dir, 'ffmpeg');
    const media = path.join(dir, 'input.mp4');
    symlinkSync(ffmpeg, siblingFfmpeg);
    writeFileSync(path.join(dir, 'ffprobe'), `#!/bin/sh\nprintf '%s\\n' '{"streams":[{"codec_type":"video","codec_name":"h264","pix_fmt":"yuv420p"},{"codec_type":"audio","codec_name":"aac","profile":"LC"}]}'\n`, { mode: 0o755 });
    execFileSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=5', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-threads', '2', '-c:a', 'aac', '-shortest', media]);
    const before = readFileSync(media);
    const child = spawnSync(process.execPath, ['-e', "require('./.test-build/media-engine.js').prepareMp4(process.argv[1]).catch(() => process.exit(1))", media], { encoding: 'utf8', env: { ...process.env, FFMPEG_PATH: siblingFfmpeg, FFPROBE_PATH: '' } });
    assert.equal(child.status, 0, child.stderr);
    assert.deepEqual(readFileSync(media), before);
    assert.match(child.stdout, /"stage":"probe","exitCode":0/);
    assert.doesNotMatch(child.stdout, /"stage":"normalize"/);
    execFileSync(ffmpeg, ['-v', 'error', '-i', media, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

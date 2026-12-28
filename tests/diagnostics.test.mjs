import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyYtDlpError, recordMediaDiagnostic } from '../.test-build/media-diagnostics.js';

test('classifies extractor failures without emitting raw diagnostics', () => {
  const cases = [
    ['HTTP Error 429: Too Many Requests', 'rate_limit'],
    ['This video is private; sign in', 'source_restricted'],
    ['HTTP Error 403: Forbidden', 'access_denied'],
    ['HTTP Error 503: Service Unavailable', 'server_failure'],
    ['Connection reset', 'network_failure'],
    ['unrecognized extractor issue', 'extractor_failure'],
  ];
  for (const [input, expected] of cases) assert.equal(classifyYtDlpError(input), expected);
  const raw = 'HTTP Error 429 https://example.test/video?token=secret';
  let logged;
  const original = console.info;
  try {
    console.info = value => { logged = value; };
    recordMediaDiagnostic('analyze', 1, null, classifyYtDlpError(raw), 123);
  } finally { console.info = original; }
  assert.deepEqual(JSON.parse(logged), { event: 'media_processing', stage: 'analyze', exitCode: 1, timeoutReason: null, errorCategory: 'rate_limit', durationMs: 123 });
  assert.doesNotMatch(logged, /secret|https|token/);
});

test('dependency check handles missing tools without exposing paths', async () => {
  const { spawnSync } = await import('node:child_process');
  const missing = '/not-present/secret-tool';
  const result = spawnSync(process.execPath, ['scripts/check-media-deps.mjs'], {
    encoding: 'utf8',
    env: { ...process.env, FFMPEG_PATH: missing, FFPROBE_PATH: missing, YTDLP_PATH: missing },
  });
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), { event: 'media_dependencies', ffmpeg: null, ffprobe: null, ytDlp: null, libx264: false, aac: false });
  assert.doesNotMatch(result.stdout + result.stderr, /secret-tool/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { extractorSignals, classifyYtDlpError, recordMediaDiagnostic } from '../.test-build/media-diagnostics.js';

test('classifies extractor failures without emitting raw diagnostics', () => {
  const cases = [
    ['HTTP Error 429: Too Many Requests', 'rate_limit'],
    ['This video is private; sign in', 'source_restricted'],
    ['HTTP Error 403: Forbidden', 'access_denied'],
    ['HTTP Error 503: Service Unavailable', 'server_failure'],
    ['WARNING: HTTP Error 429\nERROR: Sign in to view', 'source_restricted'],
    ["ERROR: [youtube] Sign in to confirm you’re not a bot", 'verification_required'],
    ["ERROR: The current session has been rate-limited by YouTube for up to an hour", 'rate_limit'],
    ["ERROR: Requested format is not available", 'no_formats'],
    ["ERROR: Video unavailable", 'video_unavailable'],
    ["ERROR: Signature extraction failed", 'runtime_failure'],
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

test('ambiguous warnings and numbers do not prove upstream throttling', () => {
  for (const message of ['unavailable, private or rate-limited', 'format 429 missing', 'got 503 bytes']) {
    assert.equal(classifyYtDlpError(message), 'extractor_failure');
  }
});

test('diagnoses missing player transport without retrying restricted sources', () => {
  const missing = '\nERROR: [youtube] Failed to extract any player response';
  assert.equal(classifyYtDlpError('WARNING: connection reset' + missing), 'network_failure');
  assert.equal(classifyYtDlpError('WARNING: HTTP Error 403 and timeout' + missing), 'provider_block');
  assert.equal(classifyYtDlpError('ERROR: All player responses are invalid. Your IP is likely being blocked by Youtube'), 'provider_block');
  assert.equal(classifyYtDlpError('WARNING: HTTP Error 429: Too Many Requests\nWARNING: HTTP Error 403' + missing), 'rate_limit');
  assert.equal(classifyYtDlpError('WARNING: video may be private or rate-limited' + missing), 'extractor_failure');
  assert.equal(classifyYtDlpError('WARNING: HTTP Error 429\nERROR: [youtube] Private video'), 'source_restricted');
  assert.deepEqual(extractorSignals('WARNING: timeout https://example.test/?key=SECRET' + missing),
    ['player_missing', 'network', 'youtube']);
});

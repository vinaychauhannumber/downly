import test from 'node:test';
import assert from 'node:assert/strict';
import { RollingLatency, observe } from '../.test-build/observability.js';
import { readBody } from '../.test-build/api-guard.js';
import {
  apiErrorMessage,
  requestAnalysis,
} from '../.test-build/api-response.js';

test('nearest-rank p95 expires idle samples and bounds high traffic', () => {
  const window = new RollingLatency();
  for (let n = 1; n <= 99; n++) window.add(n, 0);
  assert.deepEqual(window.add(100, 0), { samples: 100, p95Ms: 95 });
  assert.deepEqual(window.add(1, 300000), { samples: 1, p95Ms: 1 });
  for (let n = 0; n < 300; n++) window.add(n, 300001);
  assert.deepEqual(window.add(300, 300002), { samples: 256, p95Ms: 288 });
});

test('body deadline cancels a stalled stream and rejects incomplete JSON', async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode('{}'));
    },
    cancel() {
      cancelled = true;
    },
  });
  const request = new Request('https://example.test', {
    method: 'POST',
    duplex: 'half',
    body: stream,
    headers: { 'content-type': 'application/json' },
  });
  const result = await readBody(request, 4096, 10);
  assert.equal(result.status, 408);
  assert(cancelled);
});

test('analysis fetch times out without replaying the POST', async (t) => {
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  t.mock.method(AbortSignal, 'timeout', (ms) => {
    assert.equal(ms, 70000);
    return timeout(5);
  });
  const send = t.mock.method(
    globalThis,
    'fetch',
    (_, init) =>
      new Promise((_, reject) => {
        init.signal.addEventListener('abort', () => reject(init.signal.reason));
      }),
  );
  const keep = setTimeout(() => {}, 1000);
  try {
    await assert.rejects(
      requestAnalysis('fixture', new AbortController().signal, () => {}),
      (e) => /too long/.test(apiErrorMessage(e, '')),
    );
    assert.equal(send.mock.callCount(), 1);
  } finally {
    clearTimeout(keep);
  }
});

test('failed requests get unique trace IDs, fixed route names and redacted errors', async (t) => {
  const lines = [];
  t.mock.method(console, 'info', (line) => lines.push(JSON.parse(line)));
  const handler = observe('/api/health', () => {
    throw Error('secret');
  });
  const responses = await Promise.all(
    Array.from({ length: 24 }, () =>
      handler(new Request('https://example.test/secret')),
    ),
  );
  assert.equal(
    new Set(responses.map((r) => r.headers.get('x-trace-id'))).size,
    24,
  );
  assert(
    lines.length === 24 &&
      lines.every((r) => r.status === 500 && r.level === 'error'),
  );
  assert(!JSON.stringify(lines).includes('secret'));
  assert.equal(responses[0].status, 500);
  assert.doesNotMatch(await responses[0].text(), /secret/);
});

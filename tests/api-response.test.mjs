import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiResponseError, readApiResponse, apiErrorMessage, requestAnalysis } from '../.test-build/api-response.js';

test('preserves successful JSON and structured application errors', async () => {
  assert.deepEqual(await readApiResponse(Response.json({ success: true, data: { title: 'Test' } })), { success: true, data: { title: 'Test' } });
  const limit = await readApiResponse(Response.json({ message: 'Please wait a moment.', error: 'Too Many Requests' }, { status: 429 }));
  assert.deepEqual(limit, { success: false, message: 'Please wait a moment.', error: 'Too Many Requests' });
});

test('reports a Render hibernation rate limit without a JSON parse error', async () => {
  const response = new Response('Too Many Requests', { status: 429, headers: { 'x-render-routing': 'hibernate-rate-limited', 'content-type': 'text/plain' } });
  await assert.rejects(readApiResponse(response), err => err instanceof ApiResponseError && err.status === 429 && /rate-limited while waking up/.test(err.message));
});

test('handles HTML loading pages and gateway errors without exposing the body', async () => {
  for (const status of [200, 502, 503, 504]) {
    const response = new Response('<!DOCTYPE html><p>Starting</p>', { status, headers: { 'content-type': 'text/html' } });
    await assert.rejects(readApiResponse(response), err => err instanceof ApiResponseError && err.status === status && /temporarily unavailable/.test(err.message) && !err.message.includes('DOCTYPE'));
  }
});

test('handles plain-text 429, missing route, malformed JSON and unexpected JSON shapes', async () => {
  await assert.rejects(readApiResponse(new Response('Too Many Requests', { status: 429 })), /too many requests/);
  await assert.rejects(readApiResponse(new Response('Not Found', { status: 404 })), /media API is unavailable/);
  await assert.rejects(readApiResponse(new Response('invalid', { headers: { 'content-type': 'application/json' } })), /temporarily unavailable/);
  await assert.rejects(readApiResponse(Response.json([])), /temporarily unavailable/);
  assert.match(apiErrorMessage(new TypeError('Failed to fetch'), 'fallback'), /Could not connect/);
});

const sleeping = () => new Response('Too Many Requests', {
  status: 429, headers: { 'x-render-routing': 'hibernate-rate-limited' },
});

test('checks health before retrying a gateway-limited analysis exactly once', async t => {
  const calls = [];
  const results = [
    new Response('<html>', { status: 429, headers: { 'content-type': 'text/html' } }),
    sleeping(),
    Response.json({ success: true, service: 'downly', status: 'reachable' }),
    sleeping(),
  ];
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    calls.push([path, init.method ?? 'GET']);
    return results.shift();
  });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const pending = requestAnalysis('sample', new AbortController().signal, () => {});
  await tick();
  t.mock.timers.tick(30000);
  await tick();
  t.mock.timers.tick(60000);
  assert.equal((await pending).status, 429);
  assert.deepEqual(calls, [['/api/analyze', 'POST'], ['/api/health', 'GET'],
    ['/api/health', 'GET'], ['/api/analyze', 'POST']]);
});

test('leaves application limits alone, honors long waits and supports cancellation', async t => {
  const source = Response.json({ error: 'rate_limit' }, { status: 429 });
  const longWait = sleeping();
  longWait.headers.set('retry-after', '300');
  const responses = [source, longWait, sleeping()];
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => responses.shift());
  const controller = new AbortController();
  assert.equal(await requestAnalysis('sample', controller.signal, () => assert.fail()), source);
  await assert.rejects(requestAnalysis('sample', controller.signal, () => {}), /still unavailable/);
  const pending = requestAnalysis('sample', controller.signal, () => {});
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(fetchMock.mock.callCount(), 3);
});

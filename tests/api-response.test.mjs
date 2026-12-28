import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiResponseError, readApiResponse, apiErrorMessage } from '../.test-build/api-response.js';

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

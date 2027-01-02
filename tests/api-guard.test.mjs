import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBody, throttle } from '../.test-build/api-guard.js';

function request(body, headers = {}) {
  return new Request('https://downly.co.uk/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  });
}

test('body limits count actual bytes, reject cross-site posts and malformed JSON', async () => {
  assert.deepEqual(await readBody(request('{"ok":true}')), { ok: true });
  assert.equal(
    (await readBody(request('{"ok":true}', { 'content-length': '1' }), 10))
      .status,
    413,
  );
  assert.equal(
    (await readBody(request('{}', { 'content-length': '9999' }))).status,
    413,
  );
  assert.equal(
    (await readBody(request('{}', { 'sec-fetch-site': 'cross-site' }))).status,
    403,
  );
  assert.equal(
    (await readBody(request('{}', { 'content-type': 'text/plain' }))).status,
    415,
  );
  for (const invalid of ['null', '[]', '{', new Uint8Array([0xff])])
    assert.equal((await readBody(request(invalid))).status, 400);
});

test('each route has an independent budget and an explicit retry time', () => {
  delete process.env.TRUST_PROXY_HOPS;
  for (const [route, limit] of Object.entries({
    analyze: 30,
    download: 15,
    status: 360,
    file: 90,
    pair: 600,
    health: 120,
  })) {
    for (let i = 0; i < limit; i++)
      assert.equal(throttle(request('{}'), route), undefined);
    const blocked = throttle(
      request('{}', { 'x-forwarded-for': '198.51.100.17' }),
      route,
    );
    assert.equal(blocked.status, 429);
    assert(Number(blocked.headers.get('retry-after')) >= 1);
    assert.match(blocked.headers.get('cache-control'), /no-store/);
  }
});

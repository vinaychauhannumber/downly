import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:3000';
const catalog = await readFile('src/pdf/catalog.ts', 'utf8');
const tools = Array.from(
  catalog.matchAll(/^    '([a-z0-9-]+)',$/gm),
  (m) => '/' + m[1],
);
assert.equal(new Set(tools).size, 32);
const pages = ['/', '/pdf-tools', ...tools];

async function get(path) {
  const response = await fetch(origin + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(response.status, 200, path);
  return response;
}

const ads = await (await get('/ads.txt')).text();
assert.match(ads, /^# No authorized sellers\s*$/);
const notices = await (await get('/pdf-licenses/index.txt')).text();
const files = [
  ...notices.matchAll(/(?:^|\s)(\/pdf(?:js|-licenses)\/\S+)/gm),
].map((m) => m[1].replace(/\.$/, ''));
assert.ok(files.length >= 20);
for (const path of files) {
  const response = await get(path);
  assert.doesNotMatch(response.headers.get('content-type') || '', /text\/html/);
  assert.ok((await response.text()).trim().length > 30, path);
}
console.log('License and worker files verified', files.length);
const local = /^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(origin);
const tasks = Array(local ? 4 : 1)
  .fill(pages)
  .flat();
const start = Date.now();
await Promise.all(
  Array.from({ length: local ? 8 : 1 }, async () => {
    while (tasks.length) {
      const path = tasks.shift();
      const response = await get(path);
      const html = await response.text();
      assert.doesNotMatch(
        html,
        /ca-pub-|adsbygoogle|googlesyndication|google-adsense-account/i,
        path,
      );
      assert.match(html, /Downly/);
      if (path === '/')
        assert.doesNotMatch(
          html,
          /transformers\.min\.js|soffice\.wasm|verapdf\.wasm/,
        );
      if (['/translate-pdf', '/summarize-pdf'].includes(path))
        assert.match(
          response.headers.get('content-security-policy') || '',
          /connect-src 'self' blob:/,
        );
    }
  }),
);
console.log(
  'Ad-free page responses',
  pages.length * (local ? 4 : 1),
  'elapsed ms',
  Date.now() - start,
);

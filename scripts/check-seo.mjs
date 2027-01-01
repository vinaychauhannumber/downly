// Run after next build with next start running on localhost, or pass the live origin.
import assert from 'node:assert/strict';

const site = 'https://downly.co.uk';
const origin = process.argv[2] || 'http://127.0.0.1:3000';
const get = (path) => fetch(new URL(path, origin), { redirect: 'manual' });
const xml = await (await get('/sitemap.xml')).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert(urls.length && new Set(urls).size === urls.length);
const titles = new Set();
const descriptions = new Set();
const paths = new Set(urls.map((url) => new URL(url).pathname));
for (const url of urls) {
  const { origin: base, pathname, search, hash } = new URL(url);
  assert(base === site && !search && !hash, url);
  const response = await get(pathname);
  assert.equal(response.status, 200, url);
  const html = await response.text();
  assert(!/noindex/i.test(response.headers.get('x-robots-tag') || ''), url);
  assert(!/<meta name="robots" content="[^"]*noindex/.test(html), url);
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, url);
  assert(
    html.includes('rel="canonical" href="' + url.replace(/\/$/, '') + '"'),
    url,
  );
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = html.match(
    /<meta name="description" content="([^"]+)"/,
  )?.[1];
  assert(
    title &&
      description &&
      !titles.has(title) &&
      !descriptions.has(description),
    url,
  );
  titles.add(title);
  descriptions.add(description);
  const schema = html.match(
    /<script type="application\/ld\+json">([^<]+)<\/script>/,
  )?.[1];
  assert(schema && JSON.parse(schema)['@graph'].length, url);
  for (const [, href] of html.matchAll(/<a\b[^>]*?href="([^"]+)"/g)) {
    const target = new URL(href, url);
    if (target.origin === site && target.pathname !== '/pdf-licenses/index.txt')
      assert(paths.has(target.pathname), url + ' links to ' + href);
  }
}
for (const [alias, canonical] of Object.entries({
  '/privacy-policy': '/privacy',
  '/terms-of-service': '/terms',
  '/dmca': '/copyright',
  '/social-media-video-downloader': '/video-downloader',
  '/instagram-reels-downloader': '/instagram-reel-downloader',
})) {
  const response = await get(alias);
  assert.equal(response.status, 308, alias);
  assert.equal(
    new URL(response.headers.get('location'), origin).pathname,
    canonical,
  );
  assert(paths.has(canonical));
}
for (const param of [
  'url',
  'search',
  'q',
  'video',
  'jobId',
  'file',
  'token',
  'result',
  'download',
  'pair',
]) {
  assert.match(
    (await get('/?' + param + '=example')).headers.get('x-robots-tag') || '',
    /noindex/,
    param,
  );
}
for (const path of [
  '/llms.txt',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/pdf-licenses/index.txt',
])
  assert.equal((await get(path)).status, 200, path);
for (const path of [
  '/fr/pdf-editor',
  '/facebook-video-downloader',
  '/blog/missing',
])
  assert.equal((await get(path)).status, 404, path);
assert.equal((await get('/missing-downly-page')).status, 404);
assert.match(
  (await get('/api/health')).headers.get('x-robots-tag') || '',
  /noindex/,
);
assert(
  (await (await get('/robots.txt')).text()).includes(site + '/sitemap.xml'),
);
console.log('Verified', paths.size, 'canonical pages');

import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { origin } from './browser-target.mjs';

const site = 'https://downly.co.uk';
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ javaScriptEnabled: false });
  const get = async path => {
    const response = await page.request.get(origin + path);
    assert.equal(response.status(), 200, path);
    return response.text();
  };
  const robots = await get('/robots.txt');
  assert.match(robots, /User-Agent: \*/i);
  assert.match(robots, /Disallow: \/api\//i);
  assert(robots.includes(site + '/sitemap.xml'));
  const urls = [...(await get('/sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.equal(new Set(urls).size, urls.length);
  const pdfQuestions = new Set();
  const titles = new Set();
  const descriptions = new Set();
  for (const url of urls) {
    assert.equal(new URL(url).origin, site);
    const path = new URL(url).pathname;
    const html = await get(path);
    const data = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      const graph = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
      const answers = graph.find(n => n['@type'] === 'FAQPage')?.mainEntity || [];
      const faq = doc.querySelector('#faq');
      const text = faq?.closest('section')?.textContent || faq?.parentElement?.textContent || '';
      return {
        title: doc.title,
        description: doc.querySelector('meta[name=description]')?.content,
        canonical: doc.querySelector('link[rel=canonical]')?.href,
        og: doc.querySelector('meta[property="og:url"]')?.content,
        robots: doc.querySelector('meta[name=robots]')?.content,
        headings: doc.querySelectorAll('h1').length,
        question: answers[0]?.name,
        matched: answers.every(q => text.includes(q.name) && text.includes(q.acceptedAnswer.text)),
        graph,
      };
    }, html);
    assert.equal(data.canonical, url, path);
    assert.equal(new URL(data.og).href, url, path);
    assert.equal(data.headings, 1, path);
    assert(data.robots && !data.robots.includes('noindex'), path);
    assert(data.title && !titles.has(data.title), path);
    assert(data.description && !descriptions.has(data.description), path);
    titles.add(data.title);
    descriptions.add(data.description);
    assert(data.matched, 'FAQ mismatch on ' + path);
    if (data.graph.some(n => n.applicationCategory === 'ProductivityApplication')) {
      assert(data.question && !pdfQuestions.has(data.question), path);
      pdfQuestions.add(data.question);
    }
    const ids = new Set(data.graph.map(n => n['@id']));
    assert.equal(ids.size, data.graph.length, path);
    assert(ids.has(url + '#page'), path);
    assert(ids.has(site + '/#website'), path);
    for (const node of data.graph) {
      for (const entry of node.itemListElement || []) assert(urls.includes(entry.url || entry.item), path);
      if (node['@type'] === 'ItemList' && path === '/pdf-tools') assert.equal(node.numberOfItems, 32);
      if (node['@type'] === 'WebApplication' && path === '/pdf-editor')
        assert.equal(node.applicationCategory, 'ProductivityApplication');
    }
  }
  assert.equal(pdfQuestions.size, 32);
  console.log('Verified metadata, headings, linked data and FAQ text for', urls.length, 'sitemap pages');
} finally {
  await browser.close();
}

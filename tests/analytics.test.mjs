import { test } from 'node:test';
import assert from 'node:assert/strict';
import { track } from '../.test-build/analytics.js';

test('opt-in only, fixed event values, no pasted content or duplicate tag events', () => {
  const received = [];
  global.window = { gtag: (...args) => received.push(args), dataLayer: [] };
  process.env.NEXT_PUBLIC_GA4_ID = 'G-TEST';
  delete process.env.NEXT_PUBLIC_GTM_ID;
  track('download_ready', 'mp4');
  assert.equal(received.length, 0);
  window.downlyAnalyticsConsent = true;
  track('tool_search', 'https://private.example/');
  track('pdf_edit', 'document.pdf');
  track('tool_search', 'empty');
  assert.equal(received.length, 1);
  assert.equal(received[0][2].page_location, 'https://downly.co.uk/');
  assert.equal(received[0][2].page_referrer, '');
  process.env.NEXT_PUBLIC_GTM_ID = 'GTM-TEST';
  track('download_received', 'commons');
  window.downlyAnalyticsConsent = false;
  track('pdf_edit', 'export');
  assert.deepEqual(window.dataLayer, [
    { event: 'downly_download_received', choice: 'commons' },
  ]);
  assert.equal(received.length, 1);
  delete global.window;
});

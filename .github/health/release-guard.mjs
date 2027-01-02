// Only public, side-effect-free contracts. Do not probe /analyze or create jobs.
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const contracts = [
  [
    '/',
    (text) =>
      text.includes('id="downloader"') &&
      text.includes('placeholder="Paste video link"'),
  ],
  [
    '/pdf-tools',
    (text) =>
      text.includes('aria-label="Search PDF tools"') &&
      text.includes('href="/merge-pdf"'),
  ],
  [
    '/api/health',
    (text) => {
      const body = JSON.parse(text);
      return (
        body.success === true &&
        body.service === 'downly' &&
        body.status === 'reachable'
      );
    },
  ],
];
export async function probe(sha, send = fetch) {
  return Promise.all(
    contracts.map(async ([path, accept]) => {
      try {
        const response = await send('https://downly.co.uk' + path, {
          redirect: 'manual',
          signal: AbortSignal.timeout(12000),
          headers: { 'cache-control': 'no-cache' },
        });
        if (
          response.headers.get('x-downly-release') !== sha ||
          [401, 403, 429].includes(response.status)
        )
          return 'unknown';
        if (response.status >= 500) return 'bad';
        if (response.status !== 200) return 'unknown';
        const body = await response.text();
        try {
          return accept(body) ? 'ok' : 'bad';
        } catch {
          return 'bad';
        }
      } catch {
        return 'unknown';
      }
    }),
  );
}

export async function monitor(sha, check = probe, sleep = wait, attempts = 30) {
  let failures = contracts.map(() => 0);
  let healthy = 0;
  for (let i = 0; i < attempts; i++) {
    if (i) await sleep(20000);
    const states = await check(sha);
    console.log('Home, PDF tools, API:', states.join(', '));
    healthy = states.every((s) => s === 'ok') ? healthy + 1 : 0;
    if (healthy >= 2) return 'healthy';
    failures = states.map((s, j) => (s === 'bad' ? failures[j] + 1 : 0));
    if (failures.some((n) => n >= 3)) return 'regression';
  }
  return 'unconfirmed';
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const sha = process.env.GITHUB_SHA;
  if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Invalid release');
  const state = await monitor(sha);
  if (state === 'unconfirmed')
    throw Error(
      'Could not confirm the release. Inspect deployment status manually.',
    );
  if (state === 'regression') process.exitCode = 2;
}

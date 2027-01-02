import test from 'node:test';
import assert from 'node:assert/strict';
import { monitor, probe } from '../.github/health/release-guard.mjs';
import { rollback } from '../.github/health/rollback.mjs';

const failed = 'a'.repeat(40),
  previous = 'b'.repeat(40),
  head = 'c'.repeat(40);
const ok = ['ok', 'ok', 'ok'],
  bad = ['bad', 'ok', 'ok'];
const tick = async () => {};

test('unmarked, wrong revision, cold start and network failures never trigger a rollback', async () => {
  for (const response of [
    () => new Response(null, { status: 500 }),
    () =>
      new Response(null, {
        status: 500,
        headers: { 'X-Downly-Release': previous },
      }),
    () =>
      new Response(null, {
        status: 429,
        headers: { 'X-Downly-Release': failed },
      }),
    () => {
      throw Error('network');
    },
  ]) {
    assert.deepEqual(await probe(failed, response), [
      'unknown',
      'unknown',
      'unknown',
    ]);
  }
  const marked = await probe(
    failed,
    () => new Response('broken', { headers: { 'X-Downly-Release': failed } }),
  );
  assert.deepEqual(marked, ['bad', 'bad', 'bad']);
});
test('requires three consecutive failures on the same contract or two successful passes', async () => {
  const run = (states) =>
    monitor(failed, async () => states.shift(), tick, states.length);
  assert.equal(await run([bad, bad, ok, ok]), 'healthy');
  assert.equal(await run([bad, ['ok', 'bad', 'ok'], bad]), 'unconfirmed');
  assert.equal(await run([bad, bad, bad]), 'regression');
});

function fixture(mode) {
  const writes = [];
  let refs = 0;
  async function github(path, body, method) {
    if (body) writes.push(path);
    if (path === 'git/ref/heads/main')
      return {
        object: { sha: ++refs === 4 && mode === 'superseded' ? head : failed },
      };
    if (path === 'git/commits/' + failed)
      return {
        tree: { sha: 'tree' },
        parents: [{ sha: previous }],
        message: mode === 'loop' ? 'Downly recovery abc' : 'release',
      };
    if (path.startsWith('actions/'))
      return {
        workflow_runs: [
          { conclusion: mode === 'no-ci' ? 'failure' : 'success' },
        ],
      };
    if (path.startsWith('deployments?')) return [{ id: 1 }];
    if (path === 'deployments/1/statuses')
      return [{ state: mode === 'no-deploy' ? 'failure' : 'success' }];
    if (path === 'git/commits/' + previous) return { tree: { sha: 'old' } };
    if (path === 'git/trees/tree')
      return { tree: [{ path: '.github', type: 'tree', sha: 'workflows' }] };
    if (path === 'git/trees') {
      assert.equal(body.base_tree, 'old');
      assert.deepEqual(body.tree, [
        { path: '.github', mode: '040000', type: 'tree', sha: 'workflows' },
      ]);
      return { sha: 'restored' };
    }
    if (path === 'git/commits') {
      assert.deepEqual(body.parents, [failed]);
      assert.equal(body.tree, 'restored');
      return { sha: head };
    }
    if (path === 'git/refs') {
      assert.equal(body.ref, 'refs/heads/recovery/' + failed);
      return {};
    }
    if (path === 'pulls') {
      assert.equal(body.base, 'main');
      return { number: 42 };
    }
    if (path === 'pulls/42')
      return {
        head: { sha: mode === 'changed' ? previous : head },
        base: { ref: 'main', sha: failed },
        state: 'open',
      };
    if (path.startsWith('commits/' + head + '/check-runs'))
      return {
        check_runs: [
          {
            app: { slug: 'github-actions' },
            status: 'completed',
            conclusion: mode === 'red' ? 'failure' : 'success',
          },
        ],
      };
    if (path === 'pulls/42/merge') {
      assert.equal(method, 'PUT');
      assert.equal(body.sha, head);
      return { merged: true, sha: 'new' };
    }
    assert.fail(path);
  }
  return {
    writes,
    run: () =>
      rollback(failed, previous, github, tick, async () =>
        mode === 'recovered' ? ok : bad,
      ),
  };
}

test('recovery uses a new branch, checked PR and pinned SHA', async () => {
  const scenario = fixture('green');
  assert.equal(await scenario.run(), 'new');
  assert.deepEqual(scenario.writes, [
    'git/trees',
    'git/commits',
    'git/refs',
    'pulls',
    'pulls/42/merge',
  ]);
});
for (const mode of [
  'loop',
  'no-ci',
  'no-deploy',
  'red',
  'changed',
  'superseded',
  'recovered',
]) {
  test('refuse unsafe recovery — ' + mode, async () => {
    const scenario = fixture(mode);
    await assert.rejects(
      scenario.run(),
      /Unsafe|not verified|failed|changed|Superseded|no longer/,
    );
    assert(!scenario.writes.includes('pulls/42/merge'));
  });
}

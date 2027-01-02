import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { probe } from './release-guard.mjs';

const repo = 'vinaychauhannumber/downly';
const valid = (sha) => /^[a-f0-9]{40}$/.test(sha);
async function api(path, body, method = body ? 'POST' : 'GET') {
  const response = await fetch(
    'https://api.github.com/repos/' + repo + '/' + path,
    {
      method,
      signal: AbortSignal.timeout(20000),
      redirect: 'error',
      headers: {
        Authorization:
          'Bearer ' +
          (body ? process.env.ROLLBACK_TOKEN : process.env.GITHUB_TOKEN),
        'Content-Type': 'application/json',
        Accept: 'application/vnd.github+json',
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  if (!response.ok)
    throw Error(
      'GitHub ' +
        method +
        ' ' +
        path.split('?')[0] +
        ' returned ' +
        response.status,
    );
  return response.json();
}

export async function rollback(
  failed,
  previous,
  github = api,
  sleep = wait,
  check = probe,
) {
  if (!valid(failed) || !valid(previous) || failed === previous)
    throw Error('Invalid commit pair');
  async function current() {
    if ((await github('git/ref/heads/main')).object.sha !== failed)
      throw Error('Superseded release');
  }
  await current();
  const commit = await github('git/commits/' + failed);
  if (
    commit.parents[0]?.sha !== previous ||
    commit.message.startsWith('Downly recovery ')
  )
    throw Error('Unsafe rollback target');
  const runs = await github(
    'actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=' +
      previous +
      '&per_page=1',
  );
  if (runs.workflow_runs[0]?.conclusion !== 'success')
    throw Error('Previous CI not verified');
  const deployments = await github(
    'deployments?environment=Production&sha=' + previous + '&per_page=1',
  );
  const id = deployments[0]?.id;
  if (
    !Number.isSafeInteger(id) ||
    !(await github('deployments/' + id + '/statuses')).some(
      (d) => d.state === 'success',
    )
  )
    throw Error('Previous production deployment not verified');
  const old = await github('git/commits/' + previous);
  const config = (await github('git/trees/' + commit.tree.sha)).tree.find(
    (e) => e.path === '.github' && e.type === 'tree',
  );
  if (!config) throw Error('Missing workflow tree');
  // Retain the current .github directory. No workflow-write or force-push permission.
  const tree = await github('git/trees', {
    base_tree: old.tree.sha,
    tree: [{ path: '.github', type: 'tree', mode: '040000', sha: config.sha }],
  });
  if (tree.sha === commit.tree.sha)
    throw Error('No application changes to restore');
  const branch = 'recovery/' + failed;
  const title = 'Downly recovery ' + failed.slice(0, 12);
  const head = await github('git/commits', {
    message: title,
    tree: tree.sha,
    parents: [failed],
  });
  await current();
  await github('git/refs', { ref: 'refs/heads/' + branch, sha: head.sha });
  const pr = await github('pulls', {
    head: branch,
    base: 'main',
    title,
    body:
      'Restore application files from ' +
      previous +
      ' after repeated production probe failures. Keep current workflows.',
  });
  console.log('Recovery PR', pr.number);
  for (let n = 0; n < 40; n++) {
    await sleep(15000);
    await current();
    const pull = await github('pulls/' + pr.number);
    if (
      pull.state !== 'open' ||
      pull.head.sha !== head.sha ||
      pull.base.ref !== 'main' ||
      pull.base.sha !== failed
    )
      throw Error('Recovery PR changed');
    const checks = await github(
      'commits/' + head.sha + '/check-runs?check_name=Validate&filter=latest',
    );
    const ci = checks.check_runs.find(
      (run) => run.app?.slug === 'github-actions',
    );
    if (!ci || ci.status !== 'completed') continue;
    if (ci.conclusion !== 'success') throw Error('Recovery checks failed');
    // Avoid undoing a deployment that recovered during CI.
    const states = await check(failed);
    if (!states.includes('bad'))
      throw Error('Failure no longer confirmed. Review the recovery PR.');
    await current();
    const result = await github(
      'pulls/' + pr.number + '/merge',
      { sha: head.sha, merge_method: 'merge', commit_title: title },
      'PUT',
    );
    if (!result.merged) throw Error('Recovery not merged');
    return result.sha;
  }
  throw Error('Timed out waiting for recovery checks');
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const env = process.env;
  if (
    env.GITHUB_REPOSITORY !== repo ||
    env.GITHUB_REF !== 'refs/heads/main' ||
    env.GITHUB_EVENT_NAME !== 'push' ||
    !env.ROLLBACK_TOKEN ||
    !env.GITHUB_TOKEN
  )
    throw Error('Expected a main push and configured DOWNLY_ROLLBACK_TOKEN');
  console.log(
    'Recovery merged',
    await rollback(env.GITHUB_SHA, env.PREVIOUS_SHA),
  );
}

# Downly reliability

## Diagnosing requests

In the Render logs for downlyfree, search for `api_request` or the value of the response's `X-Trace-Id`. Each completed handler emits one JSON record. Use `route`, `status`, `durationMs`, `p95Ms`, `samples` and `slow` to investigate high latency. Match `media_span` records on `traceId` and `parentSpanId` to follow metadata extraction and queued media work. The OpenTelemetry SDK runs in the API process and exports only selected fields to stdout. It needs no collector, API key or paid service.

p95 uses nearest rank for the most recent 256 responses per route over five minutes per process. Restarting clears the window. Timings end when response headers are prepared. They exclude platform cold starts, network travel and file transfer. After 20 samples, a sustained p95 over budget sets `slow: true`. HTTP 5xx responses always carry error severity. There is no separate monitoring database or notification service.

| Handler | Initial p95 budget |
| --- | ---: |
| Health | 250 ms |
| Pairing and status | 500 ms |
| Job creation and file open | 1 s |
| Analysis | 15 s |

Incoming JSON has a ten-second read deadline. Analysis keeps its 45-second extractor budget. Browser analysis and job creation each have a 70-second request deadline. Each status fetch has up to 15 seconds within the existing 20-minute polling budget. Cancelling a wait does not cancel a job already accepted by the server. Never replay job creation automatically.

## Production recovery

Set the GitHub Actions repository secret `DOWNLY_ROLLBACK_TOKEN` to a fine-grained token scoped only to this repository with Contents and Pull requests read/write. Use an expiration and rotate it before expiry. The workflow uses the built-in read-only token for checks, deployment history and repository reads. Never put this token in the browser, Render, Vercel, a PR or a log.

On a main push, **Production health** checks the downloader, PDF directory and API health on downly.co.uk. The pages use Vercel's build SHA and the API uses Render's running SHA. Keep system environment variables enabled and preserve the `X-Downly-Release` response header through rewrites. Keep the probe contracts in sync with the downloader and PDF search markup.

- Two healthy rounds confirm rollout. Each subsequent round waits 20 seconds. The monitor stops after 30 rounds.
- A missing or unrelated revision, network failure, redirect, rate limit or login response cannot trigger a rollback. An inconclusive rollout fails the check for manual inspection. Inspect both providers if a build fails before serving the new revision.
- Three consecutive marked failures on the same endpoint trigger recovery. The old main tip must be the first parent with successful push CI and a successful Production deployment record. Recovery creates a fresh branch and PR restoring that application's tree while keeping the current .github directory. A failed check, changed PR, newer main, missing token or recovered site stops automatic merging. Review any remaining recovery PR in GitHub.
- The workflow merges only the expected commit after Validate succeeds and a final probe still shows a failure. The merge triggers normal deployments and a fresh monitor. Recovery commits cannot cause another automated rollback. A red original run remains visible. Verify the recovery run and both hosting dashboards. A rollback to code predating release markers requires manual confirmation.
- Recovery changes application source only. It cannot restore expired files, running jobs, secrets, DNS or hosting configuration. Remove the secret to disable automatic writes.

## Reproduce checks

Use Node 24, Chrome and a clean checkout. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, then `node tests/job-access.mjs`. The integration test starts a temporary loopback server, uses synthetic media, validates all six handlers and recalculates health p95. The release tests simulate GitHub and deployment failures without writing to GitHub or disrupting production.

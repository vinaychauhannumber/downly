# Downly

A full-stack Next.js web application for saving and converting **public, unrestricted video that you own or have permission to download**. Downly supports single YouTube videos/Shorts and Instagram video posts/Reels. It does not support private, login-required, age-restricted, DRM-protected, live, carousel, photo, or playlist media.

## Features

- Source metadata and available video resolutions discovered using a metadata-only probe, rather than fabricated view counts, durations, or file sizes.
- MP4 output at available resolution tiers; portrait media is classified by its shorter edge.
- MP3 at selectable target bitrates from 128 to 320 kbps. MP3 is lossy; a larger target bitrate cannot improve the source fidelity.
- Bounded FIFO media processing queue with estimated overall progress and explicit failures.
- Streaming attachment delivery, byte-range support, expiration and private (non-cached) downloads.
- Browser-local history (last 15 jobs), format selection, responsive interface, landing pages and guides.
- Basic rate limits, canonical input URL checks, validated request parameters and sanitized filenames.

## Requirements

- Node.js 20.9+ (Node 22 or 24 recommended) and npm.
- FFmpeg and ffprobe available on the media-processing host (the package also includes a platform-specific FFmpeg binary for supported platforms).
- A current yt-dlp executable on the processing host. Install it from the official project or use the existing Render build script.

## Local development

```sh
git clone https://github.com/vinaychauhannumber/downly.git
cd downly
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Test only with a public video that you own or have explicit permission to save.

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

The tests use synthetic metadata and a fake local downloader; they do not contact external platforms or fetch real media.

## Configuration

See `.env.example`. The default limits are one processing job at a time, four waiting jobs, a five-minute queue wait, 45-second analysis timeout, 10-minute download timeout, one-hour source duration, and a 250 MiB output limit. Expired completed files and job records are removed automatically after approximately 30 minutes.

The source may limit or reject automated access. Downly returns an error instead of bypassing verification or using shared account authentication. Do not configure account cookies or private credentials for media processing.

## Deployment

**Render:** `render.yaml` configures a persistent Node web service. The build script installs yt-dlp, installs npm dependencies from the lockfile and builds Next.js. The runtime also needs FFmpeg/ffprobe. Configure a writable, isolated temporary directory with restricted permissions.

**Vercel frontend + persistent backend:** Set `BACKEND_API_URL` to the Render worker origin. The Next.js rewrites forward health, analysis, download creation, status and file delivery to that worker. Do not run background jobs on ephemeral serverless instances; jobs and files are intentionally stored on one persistent worker.

The worker is currently designed for a **single process/replica**. For horizontal scaling, use a shared queue, shared rate-limit store, dedicated worker processes and private object storage. A production deployment should also enforce outbound network restrictions, disk quotas and trusted-proxy IP handling. By default rate limits are shared; set TRUST_PROXY_HOPS only after verifying your proxy chain. The configured application does not include user accounts or billing.

## Troubleshooting the hosted service

If analysis returns a non-JSON response (such as a hosting-platform loading page), Downly shows a temporary backend-unavailability message rather than a JSON parser error. On Render's free plan, the service may spin down or be limited by usage. Check the Render dashboard for deploy errors, suspension, or usage limits. Do not continually retry or send keep-alive requests to bypass hosting limits.

When the service is expected to be live, check `GET /api/health` on both the Render origin and the Vercel frontend. A successful response is JSON such as `{"success":true,"service":"downly","status":"reachable"}`; this verifies that the application route is reachable, not that the media processor or an external source is available. A non-JSON response or HTTP 429/5xx indicates a hosting or routing issue. Also verify that `BACKEND_API_URL` in Vercel points to the correct Render service origin. After updating environment variables, redeploy the frontend.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Check backend application reachability. |
| POST | `/api/analyze` | Analyze a supported URL; returns media metadata and format options. |
| POST | `/api/download` | Create a queued job using an available format/quality. |
| GET | `/api/download/status/[jobId]` | Poll job progress and get the download link on completion. |
| GET | `/api/download/file/[jobId]` | Download the completed file; supports single byte ranges. |

Analyze accepts `{ "url": "<your authorized public video URL>" }`. Download accepts the URL plus `format` (`mp4` or `mp3`) and a quality returned by analysis. The API returns 429 for rate limits and 503 for a saturated worker.

## Responsible use

Public accessibility is not permission to copy. Only use Downly where the owner has authorized downloading and the platform permits it. The service deliberately rejects restricted media and does not attempt to bypass access controls.

## License

MIT (as documented by the original project).

## PDF editor

[Browser-only PDF editing, OCR, build and testing](PDF_EDITOR.md)

## Optional Downly Companion

For permitted public YouTube videos, paste a link and choose **Use my computer**.
Download the ZIP on a computer with Node 22+, FFmpeg and current yt-dlp with EJS
on PATH. Unzip it, run `node downly.cjs` there and open the terminal link on
that computer. Create a code, enter it on Downly and approve the exact video
in the local window. Keep both tabs open. For phones on trusted Wi-Fi without
multicast discovery, opt into private IPv4 sharing before creating the code.

One MP4 per code, up to 720p and 100 MB. A local computer is required.
No YouTube login, credentials, proxy or media relay. Provider restrictions
still apply. The computer handles the video request. Render stores short-lived
WebRTC signaling in memory for a single instance, with no database. A restart
invalidates pending codes. The media file travels over a direct data channel.
See [setup and cleanup](companion/README.txt).

Run `npm run postinstall` after companion edits. For local verification use
a production server on 127.0.0.1 port 3199 and run
`TEST_VIDEO_URL="your permitted canonical YouTube watch URL" node tests/companion-live.mjs`.
The test uses two Chrome processes, a fresh package extraction, the local
signaling endpoint, and full audio and video decoding on both viewport sizes.

### Download security and backups

The public web app has two request roles. Visitors can check public links and submit jobs. Only the owner of a particular job may check it or download its file, including range requests. The owner must present the opaque cookie returned by the download POST. Keep status and file calls on the same origin and use HTTPS. The cookie is Secure, HttpOnly, SameSite Strict, host-only and expires after one hour. Completed files expire after 30 minutes. Losing the cookie or using a job created before this change requires a fresh job. The optional computer companion still uses its own local bearer credential.

Rate limits are local to each Node process. The default uses a shared bucket per route. Set TRUST_PROXY_HOPS only after verifying every route into Render, including requests that skip Vercel. The API accepts JSON up to 4 KiB for media and 16 KiB for pairing. Use BACKEND_API_URL on the server. Browser analytics measurement IDs and ownership verification values are public. Never place credentials in NEXT_PUBLIC variables.

There are no user accounts, stored login passwords or SQL clients. PDF passwords are local inputs for document encryption and decryption. If accounts or SQL storage are introduced later, require a separate review of Argon2id password storage, role grants and parameterised queries.

The Source backup workflow archives main after pushes, daily at 03:23 UTC and on manual dispatch. Each run restores every tracked file into a disposable directory and checks its Git object ID and executable bit before uploading. Artifacts request 30 days of retention. The repository is public. Never commit private files, even under unusual names. The workflow checks common sensitive paths but cannot recognise every secret. It excludes untracked data, temporary jobs, browser files, hosting configuration stored outside Git, Git history and PRs.

For a local snapshot run `python3 scripts/backup-source.py /path/to/new-folder` from the repository root. To restore, download the Source backup artifact from GitHub Actions and unzip it in an empty folder. Verify the expected commit in the filename, then run the following inside that folder.

```sh
shasum -a 256 -c SHA256SUMS && mkdir recovered && tar -xzf downly-*.tar.gz -C recovered
```

Review the restored files in a separate branch before deployment. Reconfigure private hosting settings from the original secure store. Keep a separate offline copy for recovery if GitHub access is lost.

import { spawn, execFile } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describeMedia, type SourceInfo, type MediaSource } from './media-info';
import { normalizeMediaUrl } from './media-policy';
import { extractorSignals, classifyYtDlpError, recordMediaDiagnostic, type MediaStage, type MediaErrorCategory } from './media-diagnostics';

function locateBinary(name: string, override: string | undefined, candidates: string[]): string {
  return override || candidates.find(p => existsSync(p)) || name;
}
export const FFMPEG_BIN = locateBinary('ffmpeg', process.env.FFMPEG_PATH, [
  '/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg',
  path.join(process.cwd(), 'node_modules/@ffmpeg-installer/' + process.platform + '-' + process.arch + '/ffmpeg'),
]);
const YTDLP_BIN = locateBinary('yt-dlp', process.env.YTDLP_PATH, [
  path.join(process.cwd(), 'bin/yt-dlp'), '/usr/local/bin/yt-dlp', '/usr/bin/yt-dlp', '/opt/homebrew/bin/yt-dlp',
]);

export class MediaBusyError extends Error {}
const messages: Partial<Record<MediaErrorCategory, string>> = {
  rate_limit: 'The source is limiting requests. Please try again later.',
  provider_block: 'YouTube is blocking requests from the download server. Please try again later.',
  verification_required: 'YouTube requires verification from the download server. Downly cannot fetch this video right now.',
  no_formats: 'The source did not provide any downloadable media for this video.',
  runtime_failure: 'The media processor could not read the player. Please try again later.',
  video_unavailable: 'This video is unavailable to the download server.',
  access_denied: 'The source denied access to this video.',
  source_restricted: 'This video requires access that Downly does not have.',
  network_failure: 'The connection to the source failed. Please try again later.',
  server_failure: 'The source is temporarily unavailable. Please try again later.',
  timeout: 'The media request timed out. Please try again later.',
};
export class SourceError extends Error {
  constructor(readonly category: MediaErrorCategory, readonly retryAfter?: number) {
    super(category === 'rate_limit' && retryAfter
      ? 'The source is limiting requests from Downly. Try again in ' + retryAfter + ' seconds.'
      : messages[category] ?? 'Could not read this video. Check that it is public and available.');
  }
}
type Inspection = ReturnType<typeof describeMedia>;
type SourceState = {
  pending: Map<string, Promise<Inspection>>;
  recent: Map<string, { expires: number; value: Inspection }>;
  blocked: Map<MediaSource['platform'], { until: number; fallbackSeconds: number }>;
};
// Next may bundle the analyze and download routes separately on the same worker.
const shared = globalThis as typeof globalThis & { __downlySources?: SourceState };
const sources: SourceState = shared.__downlySources ??= {
  pending: new Map(), recent: new Map(), blocked: new Map(),
};

export function checkSourceCooldown(url: string) {
  const source = normalizeMediaUrl(url);
  if (!source) throw new Error('Unsupported media URL.');
  const remaining = (sources.blocked.get(source.platform)?.until ?? 0) - Date.now();
  if (remaining > 0) throw new SourceError('rate_limit', Math.ceil(remaining / 1000));
  return source;
}

async function extract(source: MediaSource, args: string[], timeout: number, progress?: (percent: number) => void, dir?: string) {
  checkSourceCooldown(source.url);
  const youtube = source.platform === 'youtube';
  const runtime = youtube ? ['--js-runtimes', 'node:' + process.execPath, '--extractor-retries', '0'] : [];
  const previous = sources.blocked.get(source.platform);
  try {
    const result = await run([...runtime, ...args, '--', source.url], timeout, progress, dir);
    // A slower success must never clear another request's newer cooldown.
    if (previous && previous === sources.blocked.get(source.platform)) sources.blocked.delete(source.platform);
    return result;
  } catch (error) {
    if (!(error instanceof SourceError) || error.category !== 'rate_limit') throw error;
    const now = Date.now();
    const current = sources.blocked.get(source.platform);
    // Increase the wait only for successive throttled attempts, not parallel failures.
    const fallbackSeconds = youtube && current && now - current.until < 3_600_000
      ? (current.until > now ? current.fallbackSeconds : Math.min(3600, current.fallbackSeconds * 2))
      : 120;
    const delay = error.retryAfter ?? fallbackSeconds;
    const until = Math.max(current?.until ?? 0, now + delay * 1000);
    sources.blocked.set(source.platform, { until, fallbackSeconds });
    throw new SourceError('rate_limit', Math.ceil((until - now) / 1000));
  }
}

function run(args: string[], timeoutMs: number, onProgress?: (percent: number) => void, workDir?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Ignore host configuration and do not provide shared authentication/cookies or access-control workarounds.
    const env: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV ?? "production" };
    for (const key of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TMPDIR', 'TEMP', 'TMP', 'SystemRoot', 'WINDIR', 'PATHEXT']) {
      if (process.env[key]) env[key] = process.env[key];
    }
    const socketTimeout = onProgress ? '20' : '10';
    const proc = spawn(/* turbopackIgnore: true */ YTDLP_BIN, ['--ignore-config', '--no-playlist', '--no-cache-dir', '--socket-timeout', socketTimeout, ...args], { shell: false, env, detached: process.platform !== 'win32' });
    const output: Buffer[] = [];
    let totalBytes = 0;
    let stderr = '';
    let progressBuffer = '';
    let settled = false;
    let abortError: Error | undefined;
    const started = Date.now();
    const stage: MediaStage = onProgress ? 'download' : 'analyze';
    let exitCode: number | null = null;
    let timeoutReason: 'deadline' | null = null;
    let category: MediaErrorCategory = 'none';
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      recordMediaDiagnostic(stage, exitCode, timeoutReason, category, Math.max(0, Date.now() - started));
      clearTimeout(timer);
      if (sizeMonitor) clearInterval(sizeMonitor);
      if (error) reject(error); else resolve(Buffer.concat(output).toString('utf8'));
    }
    function abort(error: Error) {
      if (abortError) return;
      abortError = error;
      category = error instanceof SourceError && error.category === 'timeout' ? 'timeout' : 'resource_limit';
      timeoutReason = category === 'timeout' ? 'deadline' : null;
      try {
        if (proc.pid && process.platform !== 'win32') process.kill(-proc.pid, 'SIGKILL');
        else proc.kill('SIGKILL');
      } catch { /* Process already exited. */ }
    }
    const timer = setTimeout(() => abort(new SourceError('timeout')), timeoutMs);
    // Bound intermediate files as well as the final output. A host disk quota is still recommended.
    const sizeMonitor = workDir ? setInterval(() => {
      try {
        const total = readdirSync(workDir).reduce((sum, name) => {
          try { return sum + statSync(path.join(workDir, name)).size; } catch { return sum; }
        }, 0);
        if (total > 500 * 1024 * 1024) abort(new Error('Temporary media exceeds the processing size limit.'));
      } catch { /* Directory is being cleaned up. */ }
    }, 1000) : undefined;
    proc.stdout.on('data', (chunk: Buffer) => {
      if (onProgress) {
        const lines = (progressBuffer + chunk.toString()).split(/\r?\n/);
        progressBuffer = lines.pop()!.slice(-1024);
        for (const line of lines) {
          const match = line.match(/\[download\]\s+([\d.]+)%/);
          if (match) onProgress(Math.min(100, Number(match[1])));
        }
      } else {
        totalBytes += chunk.length;
        if (totalBytes > 16 * 1024 * 1024) {
          abort(new Error('Media metadata exceeds the supported size.'));
          return;
        }
        output.push(chunk);
      }
    });
    proc.stderr.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-4096); });
    proc.on('error', () => { category = 'processor_unavailable'; finish(new Error('Media processor is unavailable.')); });
    proc.on('close', code => {
      exitCode = code;
      if (!abortError && code !== 0) category = classifyYtDlpError(stderr);
      if (!abortError && code !== 0) {
        console.info(JSON.stringify({ event: 'extractor_signals', stage, signals: extractorSignals(stderr) }));
      }
      if (abortError) finish(abortError);
      else if (code === 0) finish();
      else {
        const hint = stderr.match(/^retry-after:\s*(.+)$/im)?.[1]?.trim();
        const seconds = hint && /^\d+$/.test(hint) ? Number(hint) :
          hint ? Math.ceil((Date.parse(hint) - Date.now()) / 1000) : NaN;
        const fallback = category === 'rate_limit' && /rate-limited by YouTube for up to an hour/i.test(stderr) ? 3600 : undefined;
        finish(new SourceError(category, Number.isSafeInteger(seconds) && seconds > 0 ? seconds : fallback));
      }
    });
  });
}

export async function inspectMedia(url: string) {
  const source = checkSourceCooldown(url);
  const now = Date.now();
  for (const [key, entry] of sources.recent) if (entry.expires <= now) sources.recent.delete(key);
  const hit = sources.recent.get(source.url);
  if (hit) return hit.value;
  const inflight = sources.pending.get(source.url);
  if (inflight) return inflight;
  // Allow a single YouTube analysis at a time on the shared free instance.
  // Identical requests already share the pending promise above.
  if (source.platform === 'youtube' && [...sources.pending.keys()].some(url => normalizeMediaUrl(url)?.platform === 'youtube')) {
    throw new MediaBusyError('Another YouTube link is being checked. Try again shortly.');
  }
  if (sources.pending.size >= 2) throw new MediaBusyError('The media analyzer is busy. Try again shortly.');
  const task = probeSource(source);
  sources.pending.set(source.url, task);
  try {
    const value = await task;
    // Store only parsed metadata and format selectors, never raw extractor responses.
    if (sources.recent.size >= 32) sources.recent.delete(sources.recent.keys().next().value!);
    sources.recent.set(source.url, { value, expires: Date.now() + 60_000 });
    return value;
  } finally { sources.pending.delete(source.url); }
}

async function probeSource(source: MediaSource) {
  const args = ['--skip-download', '--dump-single-json',
    ...(source.platform === 'youtube' ? ['--retries', '0'] : ['--extractor-retries', '0'])];
  const deadline = Date.now() + 45_000;
  const json = await extract(source, args, 45_000).catch(async error => {
    // Only retry transient metadata failures once within the original budget.
    if (!(error instanceof SourceError) || !['network_failure', 'server_failure'].includes(error.category)) throw error;
    const delay = (error.retryAfter ?? 1) * 1000;
    if (Date.now() + delay + 5000 >= deadline) throw error;
    await new Promise(resolve => setTimeout(resolve, delay));
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw error;
    return extract(source, args, remaining);
  });
  let info: SourceInfo;
  try { info = JSON.parse(json) as SourceInfo; }
  catch { throw new SourceError('extractor_failure'); }
  return describeMedia(info, source);
}

export async function downloadMedia(url: string, selector: string, format: 'mp4' | 'mp3', quality: string, output: string, onProgress: (percent: number) => void) {
  const args = ['--ffmpeg-location', FFMPEG_BIN, '--newline', '--max-filesize', '250M', '-f', selector, '-o', output];
  if (format === 'mp3') args.push('-x', '--audio-format', 'mp3', '--audio-quality', quality.replace('kbps', 'K'));
  else args.push('--merge-output-format', 'mp4', '--remux-video', 'mp4');
  const source = checkSourceCooldown(url);
  try {
    await extract(source, args, 10 * 60 * 1000, onProgress, path.dirname(output));
  } catch (error) {
    sources.recent.delete(source.url);
    throw error;
  }
}

async function checkFrame(file: string) {
  const { stdout } = await runTool(FFMPEG_BIN, [
    '-threads', '2', '-i', file, '-map', '0:V:0', '-frames:v', '1',
    '-vf', 'scale=2:2', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1',
  ], 30_000);
  if (stdout.length !== 12) throw new Error('Missing decoded frame');
}

async function runTool(binary: string, args: string[], timeout: number) {
  return new Promise<{ stdout: Buffer }>((resolve, reject) => {
    execFile(/* turbopackIgnore: true */ binary,
      ['-hide_banner', '-loglevel', 'error', '-protocol_whitelist', 'file,pipe', '-f', 'mov', ...args],
      { env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot }, timeout, killSignal: 'SIGKILL', encoding: 'buffer', maxBuffer: 128 * 1024 },
      (error, stdout) => error ? reject(error) : resolve({ stdout }));
  });
}

async function compatibleTracks(file: string) {
  try {
    const { stdout } = await runTool(process.env.FFPROBE_PATH || 'ffprobe', [
      '-show_entries', 'stream=codec_type,codec_name,pix_fmt,profile:stream_disposition=attached_pic',
      '-of', 'json', file,
    ], 15_000);
    type Track = { codec_type: string; codec_name: string; pix_fmt?: string; profile?: string; disposition?: { attached_pic?: number } };
    const tracks: Track[] = JSON.parse(stdout.toString()).streams;
    const video = tracks.find(t => t.codec_type === 'video' && !t.disposition?.attached_pic);
    const audio = tracks.find(t => t.codec_type === 'audio');
    return {
      video: video?.codec_name === 'h264' && video.pix_fmt === 'yuv420p',
      audio: audio?.codec_name === 'aac' && audio.profile === 'LC',
    };
  } catch {
    // Some hosts only provide the bundled FFmpeg. Normalize both tracks there.
    return { video: false, audio: false };
  }
}

export async function prepareMp4(file: string) {
  const { rename, rm } = await import('node:fs/promises');
  const temp = path.join(path.dirname(file), 'compatible.mp4');
  try {
    if (statSync(file).size > 250 * 1024 * 1024) throw new Error('Oversize input');
    const tracks = await compatibleTracks(file);
    if (tracks.video && tracks.audio) {
      await checkFrame(file);
      return;
    }
    await runTool(FFMPEG_BIN, [
      '-threads', '2', '-i', file, '-map', '0:V:0', '-map', '0:a:0',
      ...(tracks.video ? ['-c:v', 'copy'] : [
        '-c:v', 'libx264', '-threads:v', '2', '-preset', 'veryfast', '-crf', '22',
        '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-pix_fmt', 'yuv420p',
      ]),
      ...(tracks.audio ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-ac', '2', '-b:a', '160k']),
      '-fs', '263192576', '-movflags', '+faststart', '-n', temp,
    ], 5 * 60_000);
    if (statSync(temp).size > 250 * 1024 * 1024) throw new Error('Oversize output');
    await checkFrame(temp);
    await rename(temp, file);
  } catch {
    throw new Error('Could not prepare a playable MP4 with video and audio. Try a different resolution.');
  } finally {
    await rm(temp, { force: true });
  }
}

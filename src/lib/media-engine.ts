import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describeMedia, type SourceInfo } from './media-info';
import { normalizeMediaUrl } from './media-policy';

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
let probing = 0;

function run(args: string[], timeoutMs: number, onProgress?: (percent: number) => void, workDir?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Ignore host configuration and do not provide shared authentication/cookies or access-control workarounds.
    const env: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV ?? "production" };
    for (const key of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TMPDIR', 'TEMP', 'TMP', 'SystemRoot', 'WINDIR', 'PATHEXT']) {
      if (process.env[key]) env[key] = process.env[key];
    }
    const proc = spawn(/* turbopackIgnore: true */ YTDLP_BIN, ['--ignore-config', '--no-playlist', '--no-cache-dir', '--socket-timeout', '20', ...args], { shell: false, env, detached: process.platform !== 'win32' });
    let output = '';
    let stderr = '';
    let progressBuffer = '';
    let settled = false;
    let abortError: Error | undefined;
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (sizeMonitor) clearInterval(sizeMonitor);
      if (error) reject(error); else resolve(output);
    }
    function abort(error: Error) {
      if (abortError) return;
      abortError = error;
      try {
        if (proc.pid && process.platform !== 'win32') process.kill(-proc.pid, 'SIGKILL');
        else proc.kill('SIGKILL');
      } catch { /* Process already exited. */ }
    }
    const timer = setTimeout(() => abort(new Error('Media processing timed out.')), timeoutMs);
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
        output += chunk.toString();
        if (output.length > 8 * 1024 * 1024) abort(new Error('Media metadata exceeds the supported size.'));
      }
    });
    proc.stderr.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-4096); });
    proc.on('error', () => finish(new Error('Media processor is unavailable.')));
    proc.on('close', code => {
      if (abortError) finish(abortError);
      else if (code === 0) finish();
      else if (/private|sign in|login|authentication|bot|403|429|not available|unavailable/i.test(stderr)) {
        finish(new Error('The source is unavailable, restricted, or rate-limited. Try an authorized public video later.'));
      } else finish(new Error('The source could not be processed.'));
    });
  });
}

export async function inspectMedia(url: string) {
  const source = normalizeMediaUrl(url);
  if (!source) throw new Error('Unsupported media URL.');
  if (probing >= 2) throw new MediaBusyError('The media analyzer is busy. Try again shortly.');
  probing++;
  try {
    const json = await run(['--skip-download', '--dump-single-json', '--', source.url], 45000);
    return describeMedia(JSON.parse(json) as SourceInfo, source);
  } finally { probing--; }
}

export async function downloadMedia(url: string, selector: string, format: 'mp4' | 'mp3', quality: string, output: string, onProgress: (percent: number) => void) {
  const args = ['--ffmpeg-location', FFMPEG_BIN, '--newline', '--max-filesize', '250M', '-f', selector, '-o', output];
  if (format === 'mp3') args.push('-x', '--audio-format', 'mp3', '--audio-quality', quality.replace('kbps', 'K'));
  else args.push('--merge-output-format', 'mp4', '--remux-video', 'mp4');
  await run([...args, '--', url], 10 * 60 * 1000, onProgress, path.dirname(output));
}

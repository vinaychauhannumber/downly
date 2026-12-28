import { spawn, execFile } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describeMedia, type SourceInfo } from './media-info';
import { normalizeMediaUrl } from './media-policy';
import { classifyYtDlpError, recordMediaDiagnostic, type MediaStage, type MediaErrorCategory } from './media-diagnostics';

function locateBinary(name: string, override: string | undefined, candidates: string[]): string {
  return override || candidates.find(p => existsSync(p)) || name;
}
export const FFMPEG_BIN = locateBinary('ffmpeg', process.env.FFMPEG_PATH, [
  '/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg',
  path.join(process.cwd(), 'node_modules/@ffmpeg-installer/' + process.platform + '-' + process.arch + '/ffmpeg'),
]);
const FFPROBE_BIN = locateBinary('ffprobe', process.env.FFPROBE_PATH, [path.join(path.dirname(FFMPEG_BIN), 'ffprobe'), '/usr/bin/ffprobe', '/usr/local/bin/ffprobe', '/opt/homebrew/bin/ffprobe']);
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
      if (error) reject(error); else resolve(output);
    }
    function abort(error: Error) {
      if (abortError) return;
      abortError = error;
      category = error.message === 'Media processing timed out.' ? 'timeout' : 'resource_limit';
      timeoutReason = category === 'timeout' ? 'deadline' : null;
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
        if (output.length > 16 * 1024 * 1024) abort(new Error('Media metadata exceeds the supported size.'));
      }
    });
    proc.stderr.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-4096); });
    proc.on('error', () => { category = 'processor_unavailable'; finish(new Error('Media processor is unavailable.')); });
    proc.on('close', code => {
      exitCode = code;
      if (!abortError && code !== 0) category = classifyYtDlpError(stderr);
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

// Decode a frame from the actual file, excluding cover art. Never expose
// decoder diagnostics (which may contain local paths) to the client.
async function checkFrame(file: string) {
  const { stdout } = await runTool(FFMPEG_BIN, [
    '-threads', '2', '-i', file, '-map', '0:V:0', '-frames:v', '1',
    '-vf', 'scale=2:2', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1',
  ], 30_000, 'frame_check');
  if (stdout.length !== 12) throw new Error('Missing decoded frame');
}

async function runTool(binary: string, args: string[], timeout: number, stage: MediaStage) {
  const started = Date.now();
  return new Promise<{ stdout: Buffer }>((resolve, reject) => {
    execFile(/* turbopackIgnore: true */ binary,
      ['-hide_banner', '-loglevel', 'error', '-protocol_whitelist', 'file,pipe', '-f', 'mov', ...args],
      { env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot }, timeout, killSignal: 'SIGKILL', encoding: 'buffer', maxBuffer: 128 * 1024 },
      (error, stdout) => {
        const timeoutReason = error?.killed && error.signal === 'SIGKILL' && error.code !== 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' ? 'deadline' : null;
        const category: MediaErrorCategory = !error ? 'none' : timeoutReason ? 'timeout' : error.code === 'ENOENT' ? 'processor_unavailable' : error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' ? 'resource_limit' : 'processing_failure';
        recordMediaDiagnostic(stage, !error ? 0 : typeof error.code === 'number' ? error.code : null, timeoutReason, category, Math.max(0, Date.now() - started));
        if (error) reject(error); else resolve({ stdout });
      });
  });
}

async function compatibleTracks(file: string) {
  try {
    const { stdout } = await runTool(FFPROBE_BIN, [
      '-show_entries', 'stream=codec_type,codec_name,pix_fmt,profile:stream_disposition=attached_pic',
      '-of', 'json', file,
    ], 15_000, 'probe');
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
    ], 5 * 60_000, 'normalize');
    if (statSync(temp).size > 250 * 1024 * 1024) throw new Error('Oversize output');
    await checkFrame(temp);
    await rename(temp, file);
  } catch {
    throw new Error('Could not prepare a playable MP4 with video and audio. Try a different resolution.');
  } finally {
    await rm(temp, { force: true });
  }
}

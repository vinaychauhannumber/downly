import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const locate = (name, override, candidates) => override || candidates.find(existsSync) || name;
const ffmpeg = locate('ffmpeg', process.env.FFMPEG_PATH, [
  '/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg',
  path.join(process.cwd(), 'node_modules/@ffmpeg-installer', `${process.platform}-${process.arch}`, 'ffmpeg'),
]);
const ytDlp = locate('yt-dlp', process.env.YTDLP_PATH, [
  path.join(process.cwd(), 'bin/yt-dlp'), '/usr/local/bin/yt-dlp', '/usr/bin/yt-dlp', '/opt/homebrew/bin/yt-dlp',
]);
const probe = locate('ffprobe', process.env.FFPROBE_PATH, [path.join(path.dirname(ffmpeg), 'ffprobe'), '/usr/bin/ffprobe', '/usr/local/bin/ffprobe', '/opt/homebrew/bin/ffprobe']);
const run = (binary, args) => spawnSync(binary, args, { encoding: 'utf8', timeout: 3000, maxBuffer: 1024 * 1024 });
const ff = run(ffmpeg, ['-version']);
const fp = run(probe, ['-version']);
const yt = run(ytDlp, ['--ignore-config', '--version']);
const enc = run(ffmpeg, ['-hide_banner', '-encoders']);
const version = (result, pattern) => result.status === 0 ? result.stdout.match(pattern)?.[1] || 'unknown' : null;
const encoders = enc.status === 0 ? enc.stdout : '';
console.info(JSON.stringify({
  event: 'media_dependencies',
  ffmpeg: version(ff, /^ffmpeg version ([\w.+~-]+)/m),
  ffprobe: version(fp, /^ffprobe version ([\w.+~-]+)/m),
  ytDlp: version(yt, /^([\d.]+)$/m),
  libx264: /^\s*[VAS.]{6}\s+libx264\s/m.test(encoders),
  aac: /^\s*[VAS.]{6}\s+aac\s/m.test(encoders),
}));

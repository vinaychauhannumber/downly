/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Install Node.js 22 or newer.');
for (const [key, tool, flag] of [['YTDLP_PATH', 'yt-dlp', '--version'], ['FFMPEG_PATH', 'ffmpeg', '-version']]) {
  const filename = process.platform === 'win32' ? tool + '.exe' : tool;
  const exe = process.env[key] || process.env.PATH.split(path.delimiter).filter(path.isAbsolute)
    .map(dir => path.join(dir, filename)).find(file => fs.existsSync(file));
  if (!exe) throw Error('Install ' + tool + ' and add it to PATH.');
  execFileSync(exe, [flag], { stdio: 'ignore', timeout: 15000 });
  process.env[key] = exe;
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'downly-local-'));
process.env.TEMP_DIR = dir;
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0));
require('./service.cjs');

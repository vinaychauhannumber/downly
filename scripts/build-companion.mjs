import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { zipSync } from 'fflate';

const bundle = (entry, platform, define = {}) => buildSync({
  entryPoints: ['companion/' + entry], bundle: true, write: false, platform, define,
  target: 'es2022', legalComments: 'inline',
}).outputFiles[0];
const client = bundle('host.ts', 'browser').text;
const server = bundle('server.ts', 'node', {
  PAGE: JSON.stringify(readFileSync('companion/host.html', 'utf8')),
  CLIENT: JSON.stringify(client),
});
const files = {
  'downly.cjs': readFileSync('companion/launch.cjs'),
  'service.cjs': server.contents,
  'README.txt': readFileSync('companion/README.txt'),
  'clsx-LICENSE.txt': readFileSync('node_modules/clsx/license'),
  'tailwind-merge-LICENSE.txt': readFileSync('node_modules/tailwind-merge/LICENSE.md'),
};
mkdirSync('public', { recursive: true });
writeFileSync('public/downly-companion.zip', zipSync(files));

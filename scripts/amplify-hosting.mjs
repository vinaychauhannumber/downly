import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = '.amplify-hosting';
const compute = join(root, 'compute/default');
const assets = join(root, 'static');
const source = '.next/standalone';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const { version } = read('node_modules/next/package.json');
const { redirects, rewrites } = read(join(source, '.next/routes-manifest.json'));
if (!redirects.some(r => r.source === '/api/download/file/:jobId' && r.destination.startsWith('https://')) ||
    !rewrites.beforeFiles?.some(r => r.source === '/api/analyze' && r.destination.startsWith('https://'))) {
  throw Error('Build with DOWNLY_AMPLIFY=1 and an HTTPS media backend.');
}

rmSync(root, { recursive: true, force: true });
mkdirSync(compute, { recursive: true });
for (const name of ['server.js', 'package.json', 'node_modules', '.next']) {
  cpSync(join(source, name), join(compute, name), { recursive: true, dereference: true });
}
writeFileSync(join(compute, 'index.js'), `process.env.PORT = '3000';
process.env.HOSTNAME = '0.0.0.0';
require('./server.js');
`);
const bytes = readdirSync(compute, { recursive: true })
  .reduce((sum, file) => sum + statSync(join(compute, file)).size, 0);
if (bytes > 220_000_000) throw Error('Amplify compute exceeds 220 MB');

cpSync('public', assets, { recursive: true });
cpSync('.next/static', join(assets, '_next/static'), { recursive: true });
const paths = ['/_next/static/*', ...readdirSync('public', { withFileTypes: true })
  .map(entry => '/' + entry.name + (entry.isDirectory() ? '/*' : ''))];
if (paths.length >= 25) throw Error('Too many Amplify routes');
const manifest = {
  version: 1,
  framework: { name: 'next', version },
  routes: [
    ...paths.map(path => ({ path, target: { kind: 'Static' } })),
    { path: '/*', target: { kind: 'Compute', src: 'default' } },
  ],
  computeResources: [{ name: 'default', runtime: 'nodejs24.x', entrypoint: 'index.js' }],
};
writeFileSync(join(root, 'deploy-manifest.json'), JSON.stringify(manifest, null, 2));
console.log('Amplify compute bytes', bytes, 'routes', manifest.routes.length);

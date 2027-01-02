import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';
import { normalizeMediaUrl } from '../src/lib/media-policy';
import { inspectMedia } from '../src/lib/media-engine';
import { createJob, getJob } from '../src/lib/media-worker';
import { maxTransfer } from '../src/lib/local-peer';

declare const PAGE: string;
declare const CLIENT: string;
const secret = randomBytes(24).toString('hex');
const relay = process.env.DOWNLY_TEST_LOCAL === '1' ? 'http://127.0.0.1:3199' : 'https://downly.co.uk';
let origin = '';
let busy = false;
let jobId = '';
const server = createServer(async (req, res) => {
  const fail = (status: number, message: string) => {
    res.writeHead(status, { 'Content-Type': 'text/plain' });
    res.end(message);
  };
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  if (!origin || 'http://' + req.headers.host !== origin) return fail(403, 'Invalid host');
  if (req.method === 'GET' && (req.url === '/' || req.url === '/host.js')) {
    res.setHeader('Content-Type', req.url === '/' ? 'text/html; charset=utf-8' : 'text/javascript');
    return res.end(req.url === '/' ? PAGE : CLIENT);
  }
  if (req.method !== 'POST' || req.headers.origin !== origin || req.headers.authorization !== 'Bearer ' + secret)
    return fail(403, 'Open the link printed by the companion.');
  if (!Number(req.headers['content-length']) || Number(req.headers['content-length']) > 16384) return fail(413, 'Invalid size');
  try {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    if (req.url === '/lan') {
      const addresses = Object.values(networkInterfaces()).flat()
        .filter(i => i && !i.internal && i.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))
        .map(i => i!.address);
      return res.end(JSON.stringify(addresses.slice(0, 4)));
    }
    if (req.url === '/pair') {
      const result = await fetch(relay + '/api/pair', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw,
        signal: AbortSignal.timeout(65000), redirect: 'error',
      });
      res.writeHead(result.status, { 'Content-Type': 'application/json' });
      return res.end(await result.text());
    }
    if (req.url === '/save') {
      const source = typeof body.url === 'string' && normalizeMediaUrl(body.url);
      if (!source || source.platform !== 'youtube') return fail(400, 'Choose a single YouTube video.');
      if (busy) return fail(409, 'Another download is running.');
      busy = true;
      try {
        const { metadata } = await inspectMedia(source.url);
        const choice = metadata.formats.find(f => f.type === 'mp4' && ['720p', '480p', '360p'].includes(f.quality));
        if (!choice) return fail(422, 'No MP4 at 720p or below is available.');
        jobId = createJob(source.url, 'mp4', choice.quality, createHash('sha256').update(secret).digest('hex'));
        res.end(JSON.stringify({ id: jobId }));
      } finally { busy = false; }
      return;
    }
    const job = jobId && body.id === jobId ? getJob(jobId) : undefined;
    if (!job) return fail(404, 'Job unavailable.');
    if (req.url === '/status') {
      const { status, stage, progress, error, fileName } = job;
      return res.end(JSON.stringify({ status, stage, progress, error, fileName }));
    }
    if (req.url === '/file' && job.status === 'completed' && job.filePath) {
      const size = statSync(job.filePath).size;
      if (size > maxTransfer) return fail(413, 'Choose a smaller video. Limit 100 MB.');
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': size });
      const stream = createReadStream(job.filePath);
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      return stream.pipe(res);
    }
    fail(404, 'Not found.');
  } catch (error) {
    if (res.headersSent) return res.destroy();
    fail(422, error instanceof Error && error.name === 'Error' && !('code' in error)
      ? error.message : 'Could not process the request. Check your connection and tools.');
  }
});

server.listen(0, '127.0.0.1', () => {
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Cannot start companion');
  origin = 'http://127.0.0.1:' + address.port;
  console.log('Open this private link on this computer only: ' + origin + '/#' + secret);
  console.log('Keep the terminal open. Press Ctrl+C to stop.');
});

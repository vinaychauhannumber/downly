import { mediaTask } from './observability';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { JobQueue } from './job-queue';
import { inspectMedia, downloadMedia, prepareMp4 } from './media-engine';
import { boundedInt, isJobId, isValidQuality, normalizeMediaUrl } from './media-policy';
import { createSafeFileName } from './security';
import { formatFileSize } from './utils';
import type { JobProgress, MediaFormatType } from './types';

const TEMP_DIR = path.resolve(process.env.TEMP_DIR || (process.env.VERCEL ? '/tmp/.tmp_downloads' : '.tmp_downloads'));
const TTL = 30 * 60 * 1000;
const QUEUE_WAIT_LIMIT = 5 * 60 * 1000;
const MAX_BYTES = 250 * 1024 * 1024;
type Job = JobProgress & { filePath?: string; ownerHash: string };
type WorkerState = { jobs: Map<string, Job>; queue: JobQueue; cleanupStarted: boolean };
declare global {
  var __downly_worker: WorkerState | undefined;
}
const state = globalThis.__downly_worker ??= {
  jobs: new Map(),
  queue: new JobQueue(boundedInt(process.env.MEDIA_CONCURRENCY, 1, 1, 4), boundedInt(process.env.MEDIA_MAX_QUEUE, 4, 0, 20)),
  cleanupStarted: false,
};

export class QueueFullError extends Error {}

function folder(id: string) { return path.join(TEMP_DIR, id); }
function metaPath(id: string) { return path.join(folder(id), 'job.json'); }
function persist(job: Job) {
  const target = metaPath(job.jobId);
  const tmp = target + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(job), { mode: 0o600 });
  fs.renameSync(tmp, target);
}
function terminal(job: Job) { return job.status === 'completed' || job.status === 'failed'; }
function expired(job: Job) { return !!job.expiresAt && Date.parse(job.expiresAt) <= Date.now(); }

function load(jobId: string): Job | undefined {
  try {
    const job: Job = JSON.parse(fs.readFileSync(metaPath(jobId), 'utf8'));
    if (job.jobId !== jobId || !terminal(job) || expired(job)) return undefined;
    return job;
  } catch { return undefined; }
}

function collect() {
  for (const [id, job] of state.jobs) {
    if (terminal(job) && expired(job)) state.jobs.delete(id);
  }
  try {
    for (const entry of fs.readdirSync(TEMP_DIR, { withFileTypes: true })) {
      if (!entry.isDirectory() || !isJobId(entry.name)) continue;
      const current = state.jobs.get(entry.name);
      if (current && (!terminal(current) || !expired(current))) continue;
      const lastWrite = fs.statSync(folder(entry.name)).mtimeMs;
      if (Date.now() - lastWrite > TTL && !load(entry.name)) {
        fs.rmSync(folder(entry.name), { recursive: true, force: true });
      }
    }
  } catch { /* Temporary directory may be absent. */ }
}
if (!state.cleanupStarted) {
  state.cleanupStarted = true;
  setInterval(collect, 60_000).unref();
}

export function getJob(jobId: string): Job | undefined {
  if (!isJobId(jobId)) return undefined;
  const job = state.jobs.get(jobId) ?? load(jobId);
  return job && !expired(job) ? job : undefined;
}

function update(jobId: string, patch: Partial<Job>) {
  const base = state.jobs.get(jobId);
  if (!base) return;
  const job = { ...base, ...patch };
  state.jobs.set(jobId, job);
  // Only initial/terminal state needs persistence; avoid synchronous writes on every progress line.
  if (terminal(job)) {
    try { persist(job); } catch { /* The live worker can still report the result. */ }
  }
}

export function createJob(rawUrl: string, format: MediaFormatType, quality: string, ownerHash: string): string {
  if (!/^[a-f0-9]{64}$/.test(ownerHash)) throw new Error("Invalid job owner.");
  const source = normalizeMediaUrl(rawUrl);
  if (!source || !isValidQuality(format, quality)) throw new Error('Invalid media request.');
  if (state.queue.full) throw new QueueFullError('The download queue is full. Try again shortly.');
  const jobId = randomUUID();
  const job: Job = { jobId, ownerHash, status: 'queued', progress: 0, stage: 'Waiting for a download worker...', createdAt: Date.now() };
  fs.mkdirSync(folder(jobId), { recursive: true, mode: 0o700 });
  try { persist(job); } catch (error) { fs.rmSync(folder(jobId), { recursive: true, force: true }); throw error; }
  state.jobs.set(jobId, job);
  const processMedia = mediaTask('process', () => processJob(jobId, source.url, format, quality));
  state.queue.add(async () => {
    try {
      if (Date.now() - job.createdAt > QUEUE_WAIT_LIMIT) throw new Error('The queue wait expired. Please retry.');
      await processMedia();
    } catch (error) {
      // Avoid returning downloader internals, request URLs, or credentials to the client.
      const message = error instanceof Error && !(error as NodeJS.ErrnoException).code && !(error instanceof SyntaxError) ? error.message : 'Media processing failed.';
      try {
        for (const name of fs.readdirSync(folder(jobId))) if (name !== 'job.json') fs.rmSync(path.join(folder(jobId), name), { recursive: true, force: true });
      } catch { /* Cleanup will retry later. */ }
      update(jobId, { status: 'failed', stage: 'Processing failed', error: message, expiresAt: new Date(Date.now() + TTL).toISOString() });
    }
  });
  return jobId;
}

async function processJob(jobId: string, url: string, format: MediaFormatType, quality: string) {
  update(jobId, { status: 'fetching', progress: 5, stage: 'Checking source and available formats...' });
  const { metadata, choices } = await inspectMedia(url);
  const choice = choices.find(c => c.option.type === format && c.option.quality === quality);
  if (!choice) throw new Error('That format is no longer available. Analyze the URL again.');
  // Use a fixed output basename to keep source titles and format selectors out of filesystem templates.
  const output = path.join(folder(jobId), 'media.%(ext)s');
  const filePath = path.join(folder(jobId), 'media.' + format);
  update(jobId, { progress: 10, stage: 'Downloading media...' });
  let lastPercent = 10;
  await downloadMedia(metadata.url, choice.selector, format, quality, output, percent => {
    const next = 10 + Math.floor(percent * 0.75);
    if (next <= lastPercent) return;
    lastPercent = next;
    update(jobId, { progress: next, stage: 'Downloading source streams (estimated overall progress)...' });
  });
  if (format === 'mp4') {
    update(jobId, { status: 'transcoding', progress: 90, stage: 'Checking video playback and converting if needed...' });
    await prepareMp4(filePath);
  }
  update(jobId, { status: 'packaging', progress: 95, stage: 'Checking the output file...' });
  const size = fs.statSync(filePath).size;
  if (size <= 0 || size > MAX_BYTES) throw new Error('The file is empty or exceeds the 250 MB limit.');
  update(jobId, {
    status: 'completed', progress: 100, stage: 'Your download is ready!',
    fileName: createSafeFileName(metadata.title, quality, format), filePath,
    fileSize: formatFileSize(size), downloadUrl: '/api/download/file/' + jobId,
    expiresAt: new Date(Date.now() + TTL).toISOString(),
  });
}

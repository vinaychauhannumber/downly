import { observe } from '@/lib/observability';
import { NextRequest, NextResponse } from 'next/server';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { authorizedJob } from '@/lib/job-access';
import { throttle } from '@/lib/api-guard';
import { isJobId } from '@/lib/media-policy';

async function handle(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const limited = throttle(req, 'file');
  if (limited) return limited;
  const { jobId } = await context.params;
  if (!isJobId(jobId)) return new NextResponse('Invalid job ID', { status: 400 });
  const job = authorizedJob(req, jobId, 'file');
  if (!job || job.status !== 'completed' || !job.filePath || !job.fileName) {
    return new NextResponse('Download Not Found or Expired', { status: 404, headers: { 'Cache-Control':'private, no-store' } });
  }
  try {
    const stats = await stat(job.filePath);
    if (!stats.isFile()) return new NextResponse('Download Not Found', { status: 404, headers: { 'Cache-Control':'private, no-store' } });
    const size = stats.size;
    const fileName = job.fileName;
    const safeAscii = fileName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    const headers = new Headers({
      'Content-Type': fileName.endsWith('.mp3') ? 'audio/mpeg' : 'video/mp4',
      'Content-Disposition': `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodeURIComponent(fileName).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())}`,
      'Cache-Control': 'private, no-store, no-transform',
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
    });
    let start = 0, end = size - 1, status = 200;
    const range = req.headers.get('range');
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match && (match[1] || match[2])) {
        if (!match[1]) start = Math.max(0, size - Number(match[2]));
        else { start = Number(match[1]); end = match[2] ? Math.min(end, Number(match[2])) : end; }
      }
      if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) {
        return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size, 'Cache-Control': 'private, no-store' } });
      }
      status = 206;
      headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    }
    headers.set('Content-Length', String(end - start + 1));
    const stream = createReadStream(job.filePath, { start, end });
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { status, headers });
  } catch {
    return new NextResponse('Download Not Found or Expired', { status: 404, headers: { 'Cache-Control':'private, no-store' } });
  }
}

export const GET = observe('/api/download/file/[jobId]', handle);

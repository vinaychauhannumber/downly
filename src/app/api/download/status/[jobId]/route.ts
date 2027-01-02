import { observe } from '@/lib/observability';
import { NextRequest, NextResponse } from 'next/server';
import { isJobId } from '@/lib/media-policy';
import { authorizedJob } from '@/lib/job-access';
import { throttle } from '@/lib/api-guard';

async function handle(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const limited = throttle(req, 'status');
  if (limited) return limited;
  try {
    const { jobId } = await context.params;

    if (!isJobId(jobId)) {
      return NextResponse.json(
        { error: 'Invalid Job ID' },
        { status: 400 }
      );
    }

    const job = authorizedJob(req, jobId, 'status');
    if (!job) {
      return NextResponse.json(
        {
          error: 'Job Not Found',
          message: 'The requested download job has expired or does not exist.',
        },
        { status: 404, headers: { 'Cache-Control':'private, no-store' } }
      );
    }

    return NextResponse.json({
      success: true,
      job: {
        jobId: job.jobId,
        status: job.status,
        progress: job.progress,
        stage: job.stage,
        fileName: job.fileName,
        fileSize: job.fileSize,
        downloadUrl: job.downloadUrl,
        error: job.error,
        expiresAt: job.expiresAt,
        createdAt: job.createdAt,
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not fetch job status' }, { status: 500 });
  }
}

export const GET = observe('/api/download/status/[jobId]', handle);

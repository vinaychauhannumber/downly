import { observe } from '@/lib/observability';
import { newOwner } from '@/lib/job-access';
import { throttle, readBody } from '@/lib/api-guard';
import { NextRequest, NextResponse } from 'next/server';
import { DownloadRequestSchema } from '@/lib/validators';
import { isSafeUrl } from '@/lib/security';
import { getProviderForUrl } from '@/lib/providers';
import { checkSourceCooldown, SourceError } from '@/lib/media-engine';
import { createJob, QueueFullError } from '@/lib/media-worker';

async function handle(req: NextRequest) {
  try {
    const limited = throttle(req, 'download');
    if (limited) return limited;
    const body = await readBody(req);
    if (body instanceof Response) return body;
    const validation = DownloadRequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Invalid Request',
          message: validation.error.issues?.[0]?.message || 'Invalid format or quality parameters.',
        },
        { status: 400 }
      );
    }

    const { url, format, quality } = validation.data;

    // SSRF Check
    const securityCheck = isSafeUrl(url);
    if (!securityCheck.safe) {
      return NextResponse.json(
        {
          error: 'Security Error',
          message: 'This URL is not permitted.',
        },
        { status: 400 }
      );
    }

    // Platform Check
    const provider = getProviderForUrl(url);
    if (!provider) {
      return NextResponse.json(
        {
          error: 'Unsupported Platform',
          message: 'Platform not supported for processing.',
        },
        { status: 422 }
      );
    }

    // Create job in the processing worker
    checkSourceCooldown(url);
    const owner = newOwner();
    const jobId = createJob(url, format, quality, owner.ownerHash);

    return owner.grant(NextResponse.json({
      success: true,
      jobId,
      status: 'queued',
      statusUrl: `/api/download/status/${jobId}`,
    }), jobId);
  } catch (error: unknown) {
    if (error instanceof SourceError && error.retryAfter) {
      return NextResponse.json({ error: error.category, message: error.message },
        { status: 503, headers: { 'Retry-After': String(error.retryAfter) } });
    }
    if (error instanceof QueueFullError) {
      return NextResponse.json({ error: 'Queue Full', message: error.message }, { status: 503, headers: { 'Retry-After': '30' } });
    }
    return NextResponse.json(
      {
        error: 'Processing Error',
        message: 'Could not initialize media processing. Please try again.',
      },
      { status: 500 }
    );
  }
}

export const POST = observe('/api/download', handle);

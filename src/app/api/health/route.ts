import { observe } from '@/lib/observability';
import { throttle } from '@/lib/api-guard';

export const dynamic = 'force-dynamic';

// A reachability check only; this does not spawn tools or contact media sources.
function handle(req: Request) {
  const limited = throttle(req, 'health');
  if (limited) return limited;
  return Response.json(
    { success: true, service: 'downly', status: 'reachable' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export const GET = observe('/api/health', handle);

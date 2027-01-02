import { throttle } from '@/lib/api-guard';

export const dynamic = 'force-dynamic';

// A reachability check only; this does not spawn tools or contact media sources.
export function GET(req: Request) {
  const limited = throttle(req, 'health');
  if (limited) return limited;
  return Response.json(
    { success: true, service: 'downly', status: 'reachable' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

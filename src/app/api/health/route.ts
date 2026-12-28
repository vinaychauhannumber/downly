export const dynamic = 'force-dynamic';

// A reachability check only; this does not spawn tools or contact media sources.
export function GET() {
  return Response.json(
    { success: true, service: 'downly', status: 'reachable' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

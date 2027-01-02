import { observe } from '@/lib/observability';
import { PairingRooms } from '@/lib/pairing';
import { throttle, readBody } from '@/lib/api-guard';

const rooms = new PairingRooms();
async function handle(request: Request) {
  const reply = (status: number, sdp?: string) =>
    Response.json({ sdp }, { status, headers: { 'Cache-Control': 'no-store' } });
  const limited = throttle(request, 'pair');
  if (limited) return limited;
  const body = await readBody(request, 16384);
  if (body instanceof Response) return body;
  const result = rooms.exchange(body);
  return reply(result.status, result.sdp);
}

export const POST = observe('/api/pair', handle);

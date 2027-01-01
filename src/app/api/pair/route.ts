import { PairingRooms } from '@/lib/pairing';
import { checkRateLimit, requestRateKey } from '@/lib/security';

const rooms = new PairingRooms();
export async function POST(request: Request) {
  const reply = (status: number, sdp?: string) =>
    Response.json({ sdp }, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.headers.get('content-type') !== 'application/json') return reply(415);
  const length = Number(request.headers.get('content-length'));
  if (length > 16384) return reply(413);
  if (!checkRateLimit('pair:' + requestRateKey(request.headers), 600).allowed) return reply(429);
  // A forwarded POST can be chunked. Bound the actual bytes before parsing.
  const reader = request.body?.getReader();
  if (!reader) return reply(400);
  let body;
  try {
    const buffer = new Uint8Array(16384);
    let offset = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.length > buffer.length) {
        await reader.cancel();
        return reply(413);
      }
      buffer.set(value, offset);
      offset += value.length;
    }
    body = JSON.parse(new TextDecoder().decode(buffer.subarray(0, offset)));
  } catch { return reply(400); }
  if (!body || typeof body !== 'object') return reply(400);
  const result = rooms.exchange(body);
  return reply(result.status, result.sdp);
}

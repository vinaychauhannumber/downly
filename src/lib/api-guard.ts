import { checkRateLimit, requestRateKey } from './security';

// Requests per minute. Retain a service ceiling even when a verified
// reverse proxy supplies a distinct client address.
const budgets = {
  analyze: [30, 90],
  download: [15, 45],
  status: [360, 900],
  file: [90, 360],
  pair: [600, 1200],
  health: [120, 600],
} as const;

export function throttle(request: Request, route: keyof typeof budgets) {
  const key = requestRateKey(request.headers);
  const [client, total] = budgets[route];
  const global = checkRateLimit(
    route + ':all',
    key === 'anonymous' ? client : total,
  );
  const quota =
    global.allowed && key !== 'anonymous'
      ? checkRateLimit(route + ':' + key, client)
      : global;
  if (!quota.allowed) {
    return Response.json(
      {
        error: 'Too Many Requests',
        message: 'Please wait before trying again.',
        resetInSeconds: quota.resetInSeconds,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(quota.resetInSeconds),
          'Cache-Control': 'private, no-store',
        },
      },
    );
  }
}

// Enforce the byte cap even for chunked requests without Content-Length.
export async function readBody(request: Request, limit = 4096, timeoutMs = 10000) {
  const reject = (status: number, error: string) =>
    Response.json(
      { error },
      { status, headers: { 'Cache-Control': 'no-store' } },
    );
  if (request.headers.get('sec-fetch-site') === 'cross-site')
    return reject(403, 'Cross-site request');
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !==
    'application/json'
  )
    return reject(415, 'Expected JSON');
  if (Number(request.headers.get('content-length')) > limit)
    return reject(413, 'Payload too large');
  const reader = request.body?.getReader();
  if (!reader) return reject(400, 'Missing body');
  let expired = false;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const timer = setTimeout(() => { expired = true; cancel(); }, timeoutMs);
  try {
    const bytes = new Uint8Array(limit);
    let offset = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (expired) return reject(408, 'Request body timed out');
      if (done) break;
      if (offset + value.length > limit) {
        cancel();
        return reject(413, 'Payload too large');
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    const body: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(
        bytes.subarray(0, offset),
      ),
    );
    if (body && typeof body === 'object' && !Array.isArray(body))
      return body as Record<string, unknown>;
  } catch {
    return reject(400, 'Invalid JSON');
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
  return reject(400, 'Expected an object');
}

// Hosting platforms can return an HTML loading/error page before Next.js is reached.
export class ApiResponseError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiResponseError';
  }
}

type ApiFailure = { success: false; message?: string; error?: string };
type ApiResult<T extends object> = ({ success: true } & T) | ApiFailure;

function unexpectedResponse(response: Response): ApiResponseError {
  const status = response.status;
  if (response.headers.get('x-render-routing') === 'hibernate-rate-limited') {
    return new ApiResponseError(status, 'The media server is rate-limited while waking up. Please wait a few minutes before trying again.');
  }
  if (status === 429) {
    return new ApiResponseError(status, 'The media server is receiving too many requests. Please wait before trying again.');
  }
  if (status === 401 || status === 403) {
    return new ApiResponseError(status, 'The media server is not accessible. Please try again later.');
  }
  if (status === 404 || status === 405) {
    return new ApiResponseError(status, 'The media API is unavailable. Please try again later or contact the site owner.');
  }
  if (status >= 500 || response.ok) {
    return new ApiResponseError(status, 'The media server may be starting or temporarily unavailable. Please wait a minute and try again.');
  }
  return new ApiResponseError(status, 'The media server returned an unexpected response. Please try again later.');
}

export async function readApiResponse<T extends object>(response: Response): Promise<ApiResult<T>> {
  // The Render routing header (when forwarded) identifies a platform error,
  // not an application-level rate limit or a problem with the submitted URL.
  if (response.headers.get('x-render-routing') === 'hibernate-rate-limited') {
    throw unexpectedResponse(response);
  }
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json' && !type?.endsWith('+json')) {
    throw unexpectedResponse(response);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") throw error;
    throw unexpectedResponse(response);
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw unexpectedResponse(response);
  }
  const data = payload as Record<string, unknown>;
  if (response.ok && data.success === true) {
    return payload as { success: true } & T;
  }
  // Preserve structured application error messages; never show raw HTML,
  // unexpected response bodies, or JSON parser exceptions to the user.
  const message = typeof data.message === 'string' ? data.message : undefined;
  const error = typeof data.error === 'string' ? data.error : undefined;
  if (message || error) return { success: false, message, error };
  throw unexpectedResponse(response);
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiResponseError) return error.message;
  if (error instanceof Error && error.name === 'TimeoutError') return 'The media server took too long to respond. Please try again later.';
  if (error instanceof TypeError) return 'Could not connect to the media server. Check your connection and try again.';
  return error instanceof Error ? error.message : fallback;
}

// A sleeping host can return HTML or plain text before the JSON API runs.
// Only analysis is safe to repeat. Never retry a download POST or a source error.
function startupLimit(response: Response) {
  return response.status === 429 && (
    response.headers.get('x-render-routing') === 'hibernate-rate-limited' ||
    /^(text\/plain|text\/html)\b/i.test(response.headers.get('content-type') || '')
  );
}

function waitForCheck(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, milliseconds);
    signal.addEventListener('abort', abort, { once: true });
  });
}

export async function requestAnalysis(url: string, signal: AbortSignal, waiting: () => void) {
  const analyze = () => fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ url }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(70000)]),
  });
  let response = await analyze();
  if (!startupLimit(response)) return response;
  waiting();
  const deadline = Date.now() + 120_000;
  for (const seconds of [30, 60]) {
    const hint = response.headers.get('retry-after');
    const retryAt = hint && /^\d+$/.test(hint) ? Date.now() + Number(hint) * 1000 : Date.parse(hint || '');
    const delay = Math.max(seconds * 1000, (retryAt || 0) - Date.now());
    if (Date.now() + delay >= deadline) break;
    await waitForCheck(delay, signal);
    if (Date.now() >= deadline) break;
    try {
      response = await fetch('/api/health', {
        cache: 'no-store',
        signal: AbortSignal.any([signal, AbortSignal.timeout(deadline - Date.now())]),
      });
      if (startupLimit(response)) continue;
      if (response.ok) {
        const health = await response.json();
        if (health?.success === true && health.service === 'downly' && health.status === 'reachable') {
          signal.throwIfAborted();
          return analyze();
        }
      }
    } catch {
      signal.throwIfAborted();
    }
    break;
  }
  throw new ApiResponseError(429, 'The media server is still unavailable. Your link is still in the field. Please try again later.');
}

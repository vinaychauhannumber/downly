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
  } catch {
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
  if (error instanceof TypeError) return 'Could not connect to the media server. Check your connection and try again.';
  return error instanceof Error ? error.message : fallback;
}

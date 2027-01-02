import { AsyncLocalStorage } from 'node:async_hooks';
import {
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
  type Context,
} from '@opentelemetry/api';
import {
  BasicTracerProvider,
  type SpanProcessor,
} from '@opentelemetry/sdk-trace-base';

const budgets = {
  '/api/health': 250,
  '/api/analyze': 15000,
  '/api/download': 1000,
  '/api/download/status/[jobId]': 500,
  '/api/download/file/[jobId]': 1000,
  '/api/pair': 500,
} as const;
type Route = keyof typeof budgets;

// Nearest rank over the newest 256 responses per route in the last five minutes.
export class RollingLatency {
  private samples: { at: number; ms: number }[] = [];
  add(ms: number, now = performance.now()) {
    this.samples.push({ at: now, ms });
    while (this.samples.length > 256 || this.samples[0].at <= now - 300000)
      this.samples.shift();
    const values = this.samples.map((s) => s.ms).sort((a, b) => a - b);
    return {
      samples: values.length,
      p95Ms: values[Math.ceil(values.length * 0.95) - 1],
    };
  }
}

const windows = new Map<Route, RollingLatency>();
// Private provider: never export framework URLs, headers, baggage, exception text or resource attributes.
const logs: SpanProcessor = {
  onStart() {},
  onEnd(span) {
    const { traceId, spanId } = span.spanContext();
    const durationMs =
      Math.round(span.duration[0] * 1e6 + span.duration[1] / 1000) / 1000;
    const common = {
      timestamp: new Date().toISOString(),
      service: 'downly',
      traceId,
      spanId,
      parentSpanId: span.parentSpanContext?.spanId,
      durationMs,
    };
    const route = span.attributes['http.route'] as Route | undefined;
    if (!route) {
      console.info(
        JSON.stringify({
          ...common,
          event: 'media_span',
          operation: span.name,
          failed: span.status.code === SpanStatusCode.ERROR,
        }),
      );
      return;
    }
    const window = windows.get(route) ?? new RollingLatency();
    windows.set(route, window);
    const latency = window.add(durationMs);
    const status = Number(span.attributes['http.response.status_code']);
    const slow = latency.samples >= 20 && latency.p95Ms > budgets[route];
    console.info(
      JSON.stringify({
        ...common,
        event: 'api_request',
        route,
        method: span.attributes['http.request.method'],
        status,
        ...latency,
        slow,
        level: status >= 500 ? 'error' : slow ? 'warn' : 'info',
      }),
    );
  },
  async forceFlush() {},
  async shutdown() {},
};
const tracer = new BasicTracerProvider({ spanProcessors: [logs] }).getTracer(
  'downly.api',
);
const active = new AsyncLocalStorage<Context>();

// Capture the parent at enqueue time, even when a different request drains the queue.
export function mediaTask<T>(
  operation: 'metadata' | 'process',
  task: () => Promise<T>,
) {
  const parent = active.getStore() ?? ROOT_CONTEXT;
  return async () => {
    const span = tracer.startSpan(operation, {}, parent);
    try {
      return await active.run(trace.setSpan(parent, span), task);
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  };
}

export function observe<R extends Request, A extends unknown[]>(
  route: Route,
  handler: (req: R, ...args: A) => Response | Promise<Response>,
) {
  return async (req: R, ...args: A): Promise<Response> => {
    const method =
      req.method === 'HEAD' ? 'HEAD' : req.method === 'GET' ? 'GET' : 'POST';
    const span = tracer.startSpan(
      method + ' ' + route,
      {
        kind: SpanKind.SERVER,
        attributes: {
          'http.route': route,
          'http.request.method': method,
        },
      },
      ROOT_CONTEXT,
    );
    let status = 500;
    try {
      let response: Response;
      try {
        response = await active.run(trace.setSpan(ROOT_CONTEXT, span), () =>
          handler(req, ...args),
        );
      } catch {
        response = Response.json(
          { error: 'Request failed' },
          { status: 500, headers: { 'Cache-Control': 'no-store' } },
        );
      }
      const revision = process.env.RENDER_GIT_COMMIT;
      if (
        route === '/api/health' &&
        revision &&
        /^[a-f0-9]{40}$/.test(revision)
      )
        response.headers.set('X-Downly-Release', revision);
      status = response.status;
      response.headers.set('X-Trace-Id', span.spanContext().traceId);
      return response;
    } finally {
      span.setAttribute('http.response.status_code', status);
      if (status >= 500) span.setStatus({ code: SpanStatusCode.ERROR });
      span.end();
    }
  };
}

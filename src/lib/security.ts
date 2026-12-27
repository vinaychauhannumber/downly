import { isIP } from 'node:net';
import { sanitizeFileName } from './utils';
import { boundedInt, normalizeMediaUrl } from './media-policy';

// A process-local fixed-window limiter; use a shared store for multiple replicas.
type RateLimitRecord = { count: number; resetAt: number };
const ipMap = new Map<string, RateLimitRecord>();
const MAX_KEYS = 10_000;
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of ipMap) if (now >= record.resetAt) ipMap.delete(key);
}, 60_000).unref();

// Only use the forwarding chain when a trusted proxy count has been configured.
export function requestRateKey(headers: Headers): string {
  const hops = boundedInt(process.env.TRUST_PROXY_HOPS, 0, 0, 5);
  if (!hops) return 'anonymous';
  const chain = (headers.get('x-forwarded-for') ?? '').split(',').map(value => value.trim());
  const ip = chain[chain.length - hops];
  return ip && isIP(ip) ? ip : 'anonymous';
}

export interface RateLimitResult { allowed: boolean; remaining: number; resetInSeconds: number }
export function checkRateLimit(ip: string, limit = 20, windowMs = 60_000): RateLimitResult {
  const key = ip || 'anonymous';
  const now = Date.now();
  let entry = ipMap.get(key);
  if (!entry || now >= entry.resetAt) {
    if (!entry && ipMap.size >= MAX_KEYS) return { allowed: false, remaining: 0, resetInSeconds: 60 };
    entry = { count: 0, resetAt: now + windowMs };
    ipMap.set(key, entry);
  }
  const resetInSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  if (entry.count >= limit) return { allowed: false, remaining: 0, resetInSeconds };
  entry.count++;
  return { allowed: true, remaining: limit - entry.count, resetInSeconds };
}

/** Restrict input to canonical single-media URLs on supported platforms. */
export function isSafeUrl(rawUrl: string): { safe: boolean; reason?: string } {
  return normalizeMediaUrl(rawUrl) ? { safe: true } : { safe: false, reason: 'Only supported YouTube or Instagram single-video links are permitted.' };
}

export function createSafeFileName(title: string, quality: string, extension: 'mp4' | 'mp3'): string {
  const cleanTitle = sanitizeFileName(title).replace(/[\uD800-\uDFFF]/gu, '').replace(/[\x00-\x1f\x7f]/g, '').replace(/^\.+/, '') || 'media';
  return cleanTitle + '_' + sanitizeFileName(quality) + '.' + extension;
}

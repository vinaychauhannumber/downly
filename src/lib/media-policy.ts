import type { MediaFormatType } from './types';

export const VIDEO_QUALITIES = ['1080p', '720p', '480p', '360p', 'best'] as const;
export const AUDIO_QUALITIES = ['320kbps', '256kbps', '192kbps', '128kbps'] as const;

export function isValidQuality(format: MediaFormatType, quality: string): boolean {
  const allowed: readonly string[] = format === 'mp4' ? VIDEO_QUALITIES : AUDIO_QUALITIES;
  return allowed.includes(quality);
}

export function isJobId(value: string): boolean {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
}

/** Accept only single media URLs from exact platform hosts, not arbitrary paths or user-controlled redirects. */
export function normalizeMediaUrl(input: string): { url: string; id: string; platform: 'youtube' | 'instagram' } | null {
  try {
    if (input.length > 2048) return null;
    const url = new URL(input.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const host = url.hostname;
    const parts = url.pathname.split('/').filter(Boolean);
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
      const id = host === 'youtu.be' && parts.length === 1 ? parts[0]
        : host !== 'youtu.be' && url.pathname === '/watch' ? url.searchParams.get('v')
        : host !== 'youtu.be' && parts.length === 2 && ['shorts', 'embed'].includes(parts[0]) ? parts[1] : null;
      if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
      return { id, platform: 'youtube', url: 'https://www.youtube.com/watch?v=' + id };
    }
    if (['instagram.com', 'www.instagram.com', 'instagr.am'].includes(host)) {
      const [kind, id] = parts;
      if (parts.length !== 2 || !['reel', 'reels', 'p', 'tv'].includes(kind) || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
      return { id, platform: 'instagram', url: 'https://www.instagram.com/' + (kind === 'reels' ? 'reel' : kind) + '/' + id + '/' };
    }
  } catch { /* Invalid URL. */ }
  return null;
}

export function boundedInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

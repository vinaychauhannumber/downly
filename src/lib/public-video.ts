import { normalizeMediaUrl } from './media-policy';

export type PublicVideo = {
  title: string; source: string; url: string; format: string; mime: string;
  size: number; checksum: string; width: number; height: number;
};

type CommonsEntry = {
  pageid: number;
  ns: number;
  title: string;
  imageinfo?: Array<{
    mime: string; url: string; sha1: string; size: number; width: number; height: number;
    extmetadata?: Record<string, { value?: string }>;
  }>;
};

const formats = new Map([['video/webm', 'webm'], ['video/mp4', 'mp4'], ['video/ogg', 'ogv']]);
const maxSize = 100 * 1024 * 1024;

// A mention in a description is insufficient. Require one unambiguous YouTube
// source in the credit field and explicit, unrestricted public-domain metadata.
export function publicVideo(page: CommonsEntry, id: string): PublicVideo | null {
  const info = page?.imageinfo?.[0];
  const meta = info?.extmetadata;
  if (!info || page.ns !== 6 || !Number.isSafeInteger(page.pageid) || page.pageid <= 0 ||
      typeof page.title !== 'string' || !page.title.startsWith('File:') ||
      meta?.License?.value !== 'pd' || meta.LicenseShortName?.value !== 'Public domain' ||
      meta.Copyrighted?.value?.toLowerCase() !== 'false' ||
      meta.AttributionRequired?.value?.toLowerCase() !== 'false' ||
      meta.Restrictions?.value !== '' || !meta.Credit?.value) return null;
  const sources = new Set<string>();
  for (const link of meta.Credit.value.matchAll(/<a\b[^>]*?\shref=["']([^"']+)["']/gi)) {
    const source = normalizeMediaUrl(link[1].replaceAll('&amp;', '&'));
    if (source?.platform === 'youtube') sources.add(source.id);
  }
  if (sources.size !== 1 || !sources.has(id)) return null;

  const format = formats.get(info.mime);
  if (!format || ![info.width, info.height, info.size].every(n => Number.isSafeInteger(n) && n > 0) ||
      info.size > maxSize || !/^[a-f0-9]{40}$/.test(info.sha1)) return null;
  let url;
  try { url = new URL(info.url); } catch { return null; }
  if (url.origin !== 'https://upload.wikimedia.org' || url.username || url.password ||
      !/^\/wikipedia\/commons\/[a-f0-9]\/[a-f0-9]{2}\/[^/]+$/i.test(url.pathname) ||
      !url.pathname.toLowerCase().endsWith('.' + format)) return null;
  return {
    title: page.title.slice(5), url: url.origin + url.pathname,
    source: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/' + page.pageid,
    format, mime: info.mime, size: info.size, width: info.width, height: info.height, checksum: info.sha1,
  };
}

const direct = { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' } as const;
export async function findPublicVideo(id: string, signal: AbortSignal) {
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) throw Error('Invalid video ID.');
  // Commons indexes external links by their original spelling. Keep lookups
  // sequential and stop at the first verified match or any provider failure.
  for (const prefix of ['www.youtube.com/watch?v=', 'youtu.be/', 'www.youtube.com/shorts/']) {
    signal.throwIfAborted();
    const match = await lookupCredit(prefix + id, id, signal);
    if (match) return match;
  }
  return null;
}

async function lookupCredit(query: string, id: string, signal: AbortSignal) {
  const api = new URL('https://commons.wikimedia.org/w/api.php');
  api.search = new URLSearchParams({
    action: 'query', generator: 'exturlusage', geunamespace: '6', geuprotocol: 'https',
    geuquery: query, geulimit: '10', prop: 'imageinfo',
    iiprop: 'url|extmetadata|size|mime|sha1',
    iiextmetadatafilter: 'LicenseShortName|AttributionRequired|Restrictions|Copyrighted|License|Credit',
    format: 'json', origin: '*',
  }).toString();
  const res = await fetch(api, { ...direct, signal });
  if (!res.ok) throw Error('Commons lookup unavailable');
  const data = await res.json();
  if (data.error || (!data.query && !('batchcomplete' in data))) throw Error('Commons lookup failed');
  const pages: CommonsEntry[] = Object.values(data.query?.pages ?? {});
  for (const page of pages) {
    const result = publicVideo(page, id);
    if (result) return result;
  }
  return null;
}

export async function receiveVideo(video: PublicVideo, signal: AbortSignal, progress: (percent: number) => void) {
  const response = await fetch(video.url, { ...direct, signal });
  const length = response.headers.get('content-length');
  if (!response.ok || !response.body || video.size > maxSize ||
      response.headers.get('content-type')?.split(';')[0] !== video.mime ||
      (length && Number(length) !== video.size)) throw Error('Video unavailable or changed.');
  const bytes = new Uint8Array(video.size);
  const reader = response.body.getReader();
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.length > video.size) throw Error('File exceeds declared size.');
      bytes.set(value, offset);
      offset += value.length;
      progress(Math.floor(offset * 100 / bytes.length));
    }
  } finally { await reader.cancel(); }
  if (offset !== video.size) throw Error('Incomplete file.');
  // Compare with the original file checksum published by the Commons API.
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  if (hex !== video.checksum) throw Error('The file changed during download.');
  return new Blob([bytes], { type: video.mime });
}

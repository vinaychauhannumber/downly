import type { MediaMetadata, MediaFormatOption } from './types';

type SourceFormat = {
  format_id?: string; ext?: string; width?: number; height?: number; fps?: number;
  vcodec?: string; acodec?: string; abr?: number; tbr?: number;
  filesize?: number; filesize_approx?: number; has_drm?: boolean;
};
export type SourceInfo = {
  id?: string; title?: string; uploader?: string; channel?: string; uploader_url?: string;
  channel_url?: string; thumbnail?: string; duration?: number; view_count?: number;
  availability?: string; is_live?: boolean; live_status?: string; age_limit?: number;
  _type?: string; formats?: SourceFormat[]; entries?: unknown[]; has_drm?: boolean;
};
export type MediaSource = { url: string; id: string; platform: 'youtube' | 'instagram' };
export type MediaChoice = { option: MediaFormatOption; selector: string };

const number = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;

function httpsUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try { const parsed = new URL(value); return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : undefined; }
  catch { return undefined; }
}

function sizeLabel(bytes: number | undefined): string | undefined {
  if (!bytes) return undefined;
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function durationLabel(seconds: number | undefined): string {
  if (!seconds) return 'Unknown';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  const secs = String(total % 60).padStart(2, '0');
  return hours ? hours + ':' + String(minutes).padStart(2, '0') + ':' + secs : minutes + ':' + secs;
}

export function describeMedia(info: SourceInfo, source: MediaSource): { metadata: MediaMetadata; choices: MediaChoice[] } {
  if ((info._type && info._type !== 'video') || info.entries || info.is_live || info.live_status === 'is_live' || info.live_status === 'is_upcoming' ||
      info.has_drm || (info.age_limit ?? 0) >= 18 || (info.availability && info.availability !== 'public')) {
    throw new Error('Only public, unrestricted, non-live single videos are supported.');
  }
  const duration = number(info.duration);
  if (duration && duration > 3600) throw new Error('Videos longer than one hour are not supported.');
  const formats = (Array.isArray(info.formats) ? info.formats : []).filter(f =>
    typeof f.format_id === 'string' && /^[A-Za-z0-9_.-]+$/.test(f.format_id) && !f.has_drm);
  const hasAudio = (f: SourceFormat) => !!f.acodec && f.acodec !== 'none';
  const hasVideo = (f: SourceFormat) => !!f.vcodec && f.vcodec !== 'none';
  const audio = formats.filter(f => hasAudio(f) && !hasVideo(f));
  const m4a = audio.filter(f => f.ext === 'm4a').sort((a, b) => (b.abr ?? b.tbr ?? 0) - (a.abr ?? a.tbr ?? 0))[0];
  const videos = formats.filter(f => f.ext === 'mp4' && hasVideo(f) && number(f.width) && number(f.height) && (hasAudio(f) || m4a));
  const shortSide = (f: SourceFormat) => Math.min(f.width!, f.height!);
  const isAvc = (f: SourceFormat) => Number(/^(avc1|h264)/i.test(f.vcodec ?? ''));
  videos.sort((a, b) => shortSide(b) - shortSide(a) || isAvc(b) - isAvc(a) || (b.fps ?? 0) - (a.fps ?? 0) || (b.tbr ?? 0) - (a.tbr ?? 0));
  // YouTube can change the available tracks between analysis and download.
  // Keep alternatives at the advertised dimensions and frame rate.
  const selectorFor = (video: SourceFormat) => videos
    .filter(f => f.width === video.width && f.height === video.height && f.fps === video.fps)
    .map(f => f.format_id! + (hasAudio(f) ? '' : '+' + m4a!.format_id))
    .join('/');
  const choices: MediaChoice[] = [];
  const used = new Set<string>();
  for (const cap of [1080, 720, 480, 360]) {
    const lowerBound = cap === 1080 ? 720 : cap === 720 ? 480 : cap === 480 ? 360 : 0;
    const video = videos.find(f => shortSide(f) <= cap && shortSide(f) > lowerBound);
    if (!video || used.has(video.format_id!)) continue;
    used.add(video.format_id!);
    const separate = !hasAudio(video);
    const videoSize = number(video.filesize) ?? number(video.filesize_approx);
    const audioSize = separate && m4a ? number(m4a.filesize) ?? number(m4a.filesize_approx) : 0;
    choices.push({
      selector: selectorFor(video),
      option: { type: 'mp4', quality: cap + 'p', label: video.width + ' × ' + video.height + (video.fps ? ' · ' + video.fps + ' fps' : ''),
        resolution: video.width + 'x' + video.height, fps: video.fps, hasAudio: true,
        estimatedSize: sizeLabel(videoSize && audioSize !== undefined ? videoSize + audioSize : undefined) },
    });
  }
  if (!choices.length && videos.length) {
    const video = videos[0];
    choices.push({ selector: selectorFor(video),
      option: { type: 'mp4', quality: 'best', label: video.width + ' × ' + video.height, hasAudio: true } });
  }
  const audioSource = audio.sort((a, b) => (b.abr ?? b.tbr ?? 0) - (a.abr ?? a.tbr ?? 0))[0]
    ?? formats.filter(hasAudio).sort((a, b) => (b.abr ?? b.tbr ?? 0) - (a.abr ?? a.tbr ?? 0))[0];
  if (audioSource) {
    for (const bitrate of [320, 256, 192, 128]) {
      choices.push({ selector: audioSource.format_id!, option: { type: 'mp3', quality: bitrate + 'kbps',
        label: bitrate + ' kbps target bitrate', bitrate: bitrate + ' kbps', estimatedSize: sizeLabel(duration ? duration * bitrate * 1000 / 8 : undefined) } });
    }
  }
  if (!choices.length) throw new Error('No supported unrestricted media formats are available.');
  return {
    choices,
    metadata: { id: source.id, url: source.url, platform: source.platform, title: info.title || 'Untitled video',
      author: info.channel || info.uploader || 'Unknown creator', authorUrl: httpsUrl(info.channel_url) ?? httpsUrl(info.uploader_url),
      thumbnail: httpsUrl(info.thumbnail) ?? '/favicon.svg', duration: duration ?? 0,
      durationFormatted: durationLabel(duration), viewCount: number(info.view_count),
      formats: choices.map(c => c.option) },
  };
}

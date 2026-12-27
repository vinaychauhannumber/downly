import type { IMediaProvider } from './base';
import { inspectMedia } from '../media-engine';
import { normalizeMediaUrl } from '../media-policy';
export class InstagramProvider implements IMediaProvider {
  readonly platform = 'instagram' as const;
  canHandle(url: string) { return normalizeMediaUrl(url)?.platform === this.platform; }
  async extractMetadata(url: string) {
    if (!this.canHandle(url)) throw new Error('Invalid Instagram video URL.');
    return (await inspectMedia(url)).metadata;
  }
}

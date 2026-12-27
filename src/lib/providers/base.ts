import type { MediaMetadata, SupportedPlatform } from '../types';
export interface IMediaProvider {
  platform: SupportedPlatform;
  canHandle(url: string): boolean;
  extractMetadata(url: string): Promise<MediaMetadata>;
}

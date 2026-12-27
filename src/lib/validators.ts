import { z } from 'zod';
import { isValidQuality } from './media-policy';

const mediaUrl = z.string().trim().min(1, 'Please enter a URL').max(2048).url('Please enter a valid URL');
export const AnalyzeRequestSchema = z.object({ url: mediaUrl });
export const DownloadRequestSchema = z.object({
  url: mediaUrl,
  format: z.enum(['mp4', 'mp3']),
  quality: z.string().max(16),
}).refine(value => isValidQuality(value.format, value.quality), { path: ['quality'], message: 'Invalid quality for the selected format.' });
export type AnalyzeRequestInput = z.infer<typeof AnalyzeRequestSchema>;
export type DownloadRequestInput = z.infer<typeof DownloadRequestSchema>;

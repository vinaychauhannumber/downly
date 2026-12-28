export type MediaStage = 'analyze' | 'download' | 'probe' | 'frame_check' | 'normalize';
export type MediaErrorCategory = 'none' | 'rate_limit' | 'source_restricted' | 'access_denied' | 'server_failure' | 'network_failure' | 'extractor_failure' | 'timeout' | 'resource_limit' | 'processor_unavailable' | 'processing_failure';

// Classify locally; never emit the raw extractor output, URL, arguments or credentials.
export function classifyYtDlpError(stderr: string): MediaErrorCategory {
  if (/\b429\b|too many requests|rate.?limit/i.test(stderr)) return 'rate_limit';
  if (/private|sign.?in|login|authentication|members.only|age.restrict/i.test(stderr)) return 'source_restricted';
  if (/\b403\b|bot detection/i.test(stderr)) return 'access_denied';
  if (/HTTP Error 5\d\d|\b50[0-9]\b|service unavailable/i.test(stderr)) return 'server_failure';
  if (/timed? out|connection reset|network|temporary failure in name resolution/i.test(stderr)) return 'network_failure';
  return 'extractor_failure';
}

export function recordMediaDiagnostic(stage: MediaStage, exitCode: number | null, timeoutReason: 'deadline' | null, errorCategory: MediaErrorCategory, durationMs: number): void {
  console.info(JSON.stringify({ event: 'media_processing', stage, exitCode, timeoutReason, errorCategory, durationMs }));
}

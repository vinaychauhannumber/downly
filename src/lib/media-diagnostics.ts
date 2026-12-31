export type MediaStage = 'analyze' | 'download' | 'probe' | 'frame_check' | 'normalize';
export type MediaErrorCategory = 'none' | 'verification_required' | 'no_formats' | 'runtime_failure' | 'video_unavailable' | 'rate_limit' | 'source_restricted' | 'access_denied' | 'server_failure' | 'network_failure' | 'extractor_failure' | 'timeout' | 'resource_limit' | 'processor_unavailable' | 'processing_failure';

// Classify locally; never emit the raw extractor output, URL, arguments or credentials.
export function classifyYtDlpError(stderr: string): MediaErrorCategory {
  // Prefer the final extractor error over unrelated warnings from earlier requests.
  const terminal = stderr.trim().split(/\r?\n/).reverse().find(line => /^ERROR:/i.test(line));
  if (terminal) stderr = terminal;
  if (/HTTP (?:Error )?429\b|too many requests|has been rate-limited by YouTube/i.test(stderr)) return 'rate_limit';
  if (/confirm you.re not a bot|captcha challenge/i.test(stderr)) return 'verification_required';
  if (/HTTP (?:Error )?403\b|bot detection/i.test(stderr)) return 'access_denied';
  // Generic lists of possible causes cannot identify a specific restriction.
  if (/\bor\s+rate[- ]?limit/i.test(stderr)) return 'extractor_failure';
  if (/private|sign.?in|login|authentication|members.only|age.restrict/i.test(stderr)) return 'source_restricted';
  if (/HTTP (?:Error )?5\d\d\b|service unavailable/i.test(stderr)) return 'server_failure';
  if (/timed? out|connection reset|network is unreachable|temporary failure in name resolution/i.test(stderr)) return 'network_failure';
  if (/no supported JavaScript runtime|challenge solving failed|signature extraction failed|nsig extraction failed/i.test(stderr)) return 'runtime_failure';
  if (/requested format is not available|no video formats|only images are available/i.test(stderr)) return 'no_formats';
  if (/video unavailable|content isn.t available|video has been removed/i.test(stderr)) return 'video_unavailable';
  return 'extractor_failure';
}

export function recordMediaDiagnostic(stage: MediaStage, exitCode: number | null, timeoutReason: 'deadline' | null, errorCategory: MediaErrorCategory, durationMs: number): void {
  console.info(JSON.stringify({ event: 'media_processing', stage, exitCode, timeoutReason, errorCategory, durationMs }));
}

export type MediaStage = 'analyze' | 'download' | 'probe' | 'frame_check' | 'normalize';
export type MediaErrorCategory = 'none' | 'provider_block' | 'verification_required' | 'no_formats' | 'runtime_failure' | 'video_unavailable' | 'rate_limit' | 'source_restricted' | 'access_denied' | 'server_failure' | 'network_failure' | 'extractor_failure' | 'timeout' | 'resource_limit' | 'processor_unavailable' | 'processing_failure';

// Classify locally; never emit the raw extractor output, URL, arguments or credentials.
export function classifyYtDlpError(stderr: string): MediaErrorCategory {
  // Prefer the final extractor error over unrelated warnings from earlier requests.
  const terminal = stderr.trim().split(/\r?\n/).reverse().find(line => /^ERROR:/i.test(line));
  const warnings = stderr;
  if (terminal) stderr = terminal;
  if (/HTTP (?:Error )?429\b|too many requests|has been rate-limited by YouTube/i.test(stderr)) return 'rate_limit';
  if (/all player responses are invalid|IP is likely being blocked/i.test(stderr)) return 'provider_block';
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
  // yt-dlp reports the actual upstream status in warnings, followed by a generic
  // player failure. Never infer a limit from a list of possible causes.
  if (/failed to extract any player response|no player url available|cannot identify player|unable to download (?:webpage|api page)/i.test(stderr)) {
    if (/HTTP (?:Error )?429\b|too many requests/i.test(warnings)) return 'rate_limit';
    if (/captcha challenge|confirm you.re not a bot/i.test(warnings)) return 'verification_required';
    if (/HTTP (?:Error )?403\b|IP is likely being blocked/i.test(warnings)) return 'provider_block';
    if (/captcha|sign.in|blocked|forbidden|restricted/i.test(warnings)) return 'extractor_failure';
    if (/timed? out|connection reset|network is unreachable|temporary failure in name resolution/i.test(warnings)) return 'network_failure';
  }
  return 'extractor_failure';
}

// Only report fixed diagnostic labels, including when the final line is generic.
export function extractorSignals(stderr: string) {
  const checks = {
    player_missing: /failed to extract any player response|no player url|cannot identify player/i,
    invalid_player: /invalid player|player responses are invalid|wrong video/i,
    verification: /captcha|not a bot|sign.in|login required/i,
    http_429: /HTTP (?:Error )?429\b/i,
    http_403: /HTTP (?:Error )?403\b/i,
    refused: /blocked|forbidden|HTTP (?:Error )?403|denied/i,
    http_error: /HTTP (?:Error )?[45]\d\d/i,
    network: /timeout|timed? out|connection|unable to download|network|socket|name resolution/i,
    tls: /certificate|SSL|TLS/i,
    region: /country|region|geo.restricted/i,
    unavailable: /unavailable|not available|isn.t available|removed/i,
    challenge: /challenge|signature|nsig|javascript|jsc:|runtime/i,
    formats: /format|only images/i,
    token_required: /PO Token/i,
    age: /age.restrict|confirm your age/i,
    reload: /reload|refresh|try again/i,
    dependency: /module|library|importerror|executable|not found/i,
    storage: /permission|read.only|no space|disk/i,
    exception: /traceback|exception|report this issue/i,
    youtube: /\[youtube\]/i,
  };
  return Object.entries(checks).filter(([, pattern]) => pattern.test(stderr)).map(([label]) => label);
}

export function recordMediaDiagnostic(stage: MediaStage, exitCode: number | null, timeoutReason: 'deadline' | null, errorCategory: MediaErrorCategory, durationMs: number): void {
  console.info(JSON.stringify({ event: 'media_processing', stage, exitCode, timeoutReason, errorCategory, durationMs }));
}

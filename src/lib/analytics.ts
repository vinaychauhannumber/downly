// The consent manager must explicitly opt in and provide the configured Google tag.
declare global {
  interface Window {
    downlyAnalyticsConsent?: boolean;
    gtag?: (command: string, event: string, params: Record<string, unknown>) => void;
  }
}

const choices = {
  platform_detected: ['youtube', 'instagram'],
  format_selected: ['mp3', 'mp4'],
  quality_selected: ['360p','480p','720p','1080p','best','128kbps','192kbps','256kbps','320kbps'],
  download_click: ['mp3','mp4'],
  download_ready: ['mp3','mp4'],
  download_failed: ['mp3','mp4'],
  analysis_failed: ['link'],
};

export function track(event: keyof typeof choices, choice: string) {
  const id = process.env.NEXT_PUBLIC_GA4_ID;
  if (typeof window === 'undefined' || !id || !/^G-[A-Z0-9]+$/.test(id)) return;
  if (window.downlyAnalyticsConsent !== true || !choices[event].includes(choice)) return;
  try {
    window.gtag?.('event', event, {
      send_to: id, choice, page_location: 'https://downly.co.uk/',
      page_title: 'Downly', page_referrer: '', allow_ad_personalization_signals: false,
    });
  } catch { /* Optional tracking cannot interrupt a download. */ }
}

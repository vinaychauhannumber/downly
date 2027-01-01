import { reviewedTools } from './review';
export interface SeoToolData {
  slug: string;
  title: string;
  metaDescription: string;
  h1: string;
  subtitle: string;
  badge: string;
  presetPlatform: 'youtube' | 'instagram' | 'all';
  defaultFormat: 'mp4' | 'mp3';
  defaultQuality: string;
  guide: string;
  intro: {
    heading: string;
    paragraphs: string[];
  };
  features: {
    title: string;
    description: string;
    icon: string;
  }[];
  steps: {
    title: string;
    description: string;
  }[];
  formatSpecs: {
    format: string;
    resolutionOrBitrate: string;
    compatibility: string;
    recommendedFor: string;
  }[];
  faqs: {
    question: string;
    answer: string;
  }[];
  relatedSlugs: string[];
}

const tools = {
  'instagram-reel-downloader': {
    title: 'Instagram Reels Downloader and MP4 Link Check',
    h1: 'Instagram Reels Downloader', badge: 'Instagram Reels',
    metaDescription: 'Check an Instagram Reel link for available downloads. Server rate limits can interrupt processing. Learn how to find a saved MP4 on your phone.',
    copy: 'Open the Reel itself and use Share → Copy link. A profile link points to the whole account.',
    choose: 'Check the preview before choosing MP4. A tall frame can be HD even when the first number is smaller.',
    heading: 'Reading portrait video dimensions',
    detail: 'A 720 × 1280 Reel and a 1280 × 720 landscape clip have the same number of pixels. Look at both numbers before switching to a larger file. A higher setting cannot recover detail lost during upload.',
    question: 'Why did the Reel save to Files instead of Photos?',
    answer: 'The browser saves a file. On iPhone, find the MP4 in Files and use Share → Save Video if available. On Android, start in Downloads.',
    guide: 'how-to-download-instagram-reels',
    related: ['instagram-video-downloader','youtube-shorts-downloader','video-downloader'],
  },
  'instagram-video-downloader': {
    title: 'Instagram Video Downloader for Public Posts',
    h1: 'Instagram Video Downloader', badge: 'Instagram posts',
    metaDescription: 'Check a single public Instagram post for an available MP4. Learn which single posts work, how to check the preview and where to find the file on mobile.',
    copy: 'Open a single public video post on Instagram and copy its link from the share menu.',
    choose: 'Check that the preview matches the post. Select MP4 to keep its picture and sound together.',
    heading: 'Which Instagram posts work?',
    detail: 'A post link may point to a photo, a collection or one video. Downly needs a single accessible video. If the post contains several items, use a separately published video link from the creator when available.',
    question: 'Can I paste a Story or a Highlights link?',
    answer: 'No. This tool handles public video posts and Reels. It cannot save Stories, Highlights, photos or a whole carousel.',
    guide: 'how-to-download-instagram-videos-on-mobile',
    related: ['instagram-reel-downloader','video-downloader','youtube-video-downloader'],
  },
  'youtube-video-downloader': {
    title: 'YouTube Video Downloader – Public Domain Check',
    h1: 'YouTube Video Downloader', badge: 'YouTube',
    metaDescription: 'Check a YouTube link for a public-domain copy on Wikimedia Commons. Review its source, licence and file format before saving.',
    copy: 'Open one YouTube video and choose Share → Copy. Use the video link instead of the channel or playlist.',
    choose: 'Choose MP4 for playback or MP3 for listening. Compare the dimensions listed for that upload.',
    heading: 'Choosing a version for offline playback',
    detail: 'For a slide presentation, check whether small labels are readable in the original. For a spoken recording, an audio file can use less space. Downly checks the available streams before showing your options.',
    question: 'Why does a public video fail even though I can play it?',
    answer: 'A browser session may have access the downloader lacks. Videos longer than an hour are unsupported. If requests are temporarily limited, wait before trying again.',
    guide: 'how-to-download-youtube-videos-in-mp4',
    related: ['youtube-mp4-downloader','youtube-mp3-downloader','youtube-shorts-downloader','youtube-1080p-downloader'],
  },
  'youtube-shorts-downloader': {
    title: 'YouTube Shorts Link and Format Checker',
    h1: 'YouTube Shorts Downloader', badge: 'YouTube Shorts',
    metaDescription: 'Check a YouTube Short for an available copy. Check the vertical frame size, save the clip and locate it in your mobile browser’s downloads.',
    copy: 'Pause on the Short you want. Use Share → Copy link before swiping to the next clip.',
    choose: 'Confirm the title and duration, then pick an MP4 size suited to your screen.',
    heading: 'Keeping the right clip and frame',
    detail: 'The Shorts feed advances between videos. Check the preview against the clip you shared. The saved frame follows the source, so a square upload can stay square even if you watched it on a tall screen.',
    question: 'Can I download the entire Shorts feed?',
    answer: 'Each request handles one Short. Copy the specific clip link rather than the Shorts tab of a channel.',
    guide: 'how-to-download-youtube-shorts',
    related: ['youtube-video-downloader','youtube-mp4-downloader','instagram-reel-downloader'],
  },
  'youtube-mp3-downloader': {
    title: 'YouTube MP3 Availability and Bitrate Guide',
    h1: 'YouTube to MP3 Converter', badge: 'MP3 audio',
    metaDescription: 'Check audio availability for an authorised YouTube recording. Compare 128 to 320 kbps target bitrates and estimate how much storage a spoken recording will need.',
    copy: 'Copy the YouTube share link for a recording you own or have permission to convert.',
    choose: 'Select MP3 and choose a target bitrate. For speech, try 128 kbps first.',
    heading: 'Estimating MP3 size for a recording',
    detail: 'Ten minutes at 128 kbps takes about 9.6 MB. At 320 kbps it takes about 24 MB. Both estimates exclude small file headers. Encoding at a higher bitrate cannot restore sounds already missing from the original.',
    question: 'Why is the MP3 option missing?',
    answer: 'The server must find an accessible audio stream. A silent upload or unavailable audio track cannot be converted to MP3.',
    guide: 'how-to-convert-youtube-videos-to-mp3',
    related: ['youtube-video-downloader','youtube-mp4-downloader','video-downloader'],
  },
  'youtube-mp4-downloader': {
    title: 'YouTube MP4 Availability and Playback Checks',
    h1: 'YouTube to MP4 Downloader', badge: 'MP4 video',
    metaDescription: 'Check for an authorised YouTube MP4 with sound. Check available streams, choose a resolution and troubleshoot files that play audio without a picture.',
    copy: 'Copy a public YouTube watch link and check that the original plays with sound.',
    choose: 'Pick MP4 and check the dimensions. Wait for video and audio processing to finish.',
    heading: 'What goes into an MP4 file?',
    detail: 'An MP4 container can hold separate video and audio tracks. Downly looks for an MP4 with sound or a compatible audio stream to pair with the picture. A file extension alone cannot tell you whether a player can decode both.',
    question: 'What if I hear audio but see no video?',
    answer: 'Check that the download finished and test the file in another player. If both players fail, retry at a lower available resolution and report the device and player if the issue persists.',
    guide: 'how-to-download-youtube-videos-in-mp4',
    related: ['youtube-720p-downloader','youtube-1080p-downloader','youtube-mp3-downloader'],
  },
  'youtube-1080p-downloader': {
    title: 'YouTube 1080p Options and Full HD Dimensions',
    h1: 'YouTube 1080p Downloader', badge: 'Full HD',
    metaDescription: 'Check whether a YouTube video offers a 1080p MP4. Compare source dimensions, understand missing Full HD options and choose a smaller file if needed.',
    copy: 'Copy the YouTube video link for a clip with fine detail, such as a screen recording.',
    choose: 'Look for 1920 × 1080 or 1080 × 1920 in the MP4 choices. Check the dimensions before saving.',
    heading: 'When Full HD helps',
    detail: 'Full HD can make small text clearer on a large display. Resolution labels group similar sizes by the shorter edge, so a widescreen source can have different dimensions. The listed width and height describe the actual stream.',
    question: 'Will the tool enlarge a 720p upload?',
    answer: 'Downly selects from available streams. If no Full HD stream is offered, choose the best listed size or use the original file from the creator.',
    guide: 'how-to-download-youtube-videos-in-1080p',
    related: ['youtube-720p-downloader','youtube-mp4-downloader','youtube-video-downloader'],
  },
  'youtube-720p-downloader': {
    title: 'YouTube 720p Options and HD File Sizes',
    h1: 'YouTube 720p Downloader', badge: 'HD video',
    metaDescription: 'Compare 720p YouTube options for a smaller screen or limited storage. Compare HD dimensions and estimated file sizes before saving a video to your device.',
    copy: 'Use the Share button on one YouTube video and copy its URL.',
    choose: 'Look for the 720p group and compare the size estimate, when shown, with higher resolutions.',
    heading: 'Trading detail for storage space',
    detail: 'A 1280 × 720 frame contains about 44% as many pixels as a 1920 × 1080 frame. Compression and frame rate also affect file size. For a phone, compare estimates before choosing the larger version.',
    question: 'Why is a smaller version still taking time?',
    answer: 'The source may deliver picture and sound separately. Combining them takes time even for smaller frames. Wait for the current job before starting another.',
    guide: 'how-to-download-youtube-videos-in-1080p',
    related: ['youtube-1080p-downloader','youtube-video-downloader','youtube-mp4-downloader'],
  },
  'video-downloader': {
    title: 'Online Video Downloader by Link for MP4 and MP3',
    h1: 'Online Video Downloader by Link', badge: 'Video links',
    metaDescription: 'Check a YouTube or Instagram URL for available downloads. Identify a supported link, check available video and audio formats and resolve common link errors.',
    copy: 'Use the share menu on a public Instagram video or YouTube clip. Copy only the link, without the caption.',
    choose: 'Check the platform and preview. Pick MP4 for the picture or MP3 for sound alone.',
    heading: 'Recognizing a usable video link',
    detail: 'A YouTube watch or Shorts link points to one video. On Instagram, look for a Reel or a video post. Profile pages, search results and playlist pages do not identify a single downloadable clip.',
    question: 'Can I paste a caption along with a URL?',
    answer: 'Paste the URL alone. If a messaging app copied a caption, remove the extra text and check that the link opens the intended clip.',
    guide: 'why-video-downloads-fail',
    related: ['instagram-video-downloader','instagram-reel-downloader','youtube-video-downloader','youtube-shorts-downloader'],
  },
};

export const SEO_TOOLS: Record<string, SeoToolData> = Object.fromEntries(
  Object.entries(tools).filter(([slug])=>reviewedTools.has(slug)).map(([slug, item]): [string, SeoToolData] => {
    const audio = slug === 'youtube-mp3-downloader';
    const instagram = slug.startsWith('instagram');
    return [slug, {
      slug, title: item.title, h1: item.h1, badge: item.badge, metaDescription: item.metaDescription,
      subtitle: instagram ? 'Check a public Instagram link for available files. Server rate limits can temporarily prevent downloads.' : slug.startsWith('youtube') ? (audio?'MP3 requires server access. Many YouTube links cannot be converted.':'Downly checks for public-domain copies on Wikimedia Commons. Most links have no match and server formats may be unavailable.') : item.metaDescription.split('. ')[0] + '.', guide: '/guides/' + item.guide, relatedSlugs: item.related,
      presetPlatform: instagram ? 'instagram' : slug.startsWith('youtube') ? 'youtube' : 'all',
      defaultFormat: audio ? 'mp3' : 'mp4',
      defaultQuality: audio ? '320kbps' : slug === 'youtube-720p-downloader' ? '720p' : '1080p',
      intro: { heading: item.heading, paragraphs: [item.detail] },
      steps: [
        { title: 'Copy the link', description: item.copy },
        { title: 'Paste and continue', description: instagram || audio
          ? 'Paste the link into the field above and select Continue to check available formats.'
          : 'Paste the URL and choose Continue. Downly checks YouTube links for a matching public-domain file on Wikimedia Commons. Select Prepare download to save a match in its original format. For MP4 options, select Try server instead if available.' },
        { title: 'If server formats appear', description: item.choose + ' Select Download, then Download File when ready.' },
      ],
      formatSpecs: [
        ...(!instagram && !audio ? [{format:'Original Commons file',resolutionOrBitrate:'Listed dimensions, up to 100 MB',compatibility:'WebM, MP4 or OGV player',recommendedFor:'Verified public-domain matches'}]:[]),
        { format: 'MP4', resolutionOrBitrate: '360p to 1080p when available', compatibility: 'Video players', recommendedFor: 'Picture and sound' },
        { format: 'MP3', resolutionOrBitrate: '128, 192, 256 or 320 kbps targets', compatibility: 'Audio players', recommendedFor: 'Listening only' },
      ],
      features: [
        { icon: 'Video', title: 'Source limits', description: 'Use a public video up to one hour long. Restricted media may be unavailable.' },
        { icon: 'Smartphone', title: 'Find your file', description: 'Check Files on iPhone or Downloads on Android. On PC or Mac, open your browser’s download list.' },
        { icon: 'Zap', title: 'If processing fails', description: 'Check the original link, wait if requests are limited and try a smaller available size.' },
        { icon: 'ShieldCheck', title: 'Permission', description: 'Only download content you own or have permission to save. Follow platform terms and applicable law.' },
      ],
      faqs: [{ question: item.question, answer: item.answer },
        { question: 'How long can I use the file link?', answer: 'Completed jobs expire after 30 minutes. Save the file promptly. Your browser history does not extend the link’s lifetime.' }],
    }];
  })
);

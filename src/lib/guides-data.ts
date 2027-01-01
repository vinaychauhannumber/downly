import { SEO_TOOLS } from './seo-data';

export interface GuideData {
  slug: string;
  title: string;
  metaDescription: string;
  h1: string;
  summary: string;
  category: 'Instagram' | 'YouTube' | 'Audio' | 'Tips';
  readTime: string;
  modifiedDate: string;
  sections: {
    heading: string;
    content: string[];
    tips?: string[];
  }[];
  steps?: {
    name: string;
    text: string;
  }[];
  faqs: {
    question: string;
    answer: string;
  }[];
  relatedToolSlug: string;
}

type Story = {
  slug: string; title: string; category: GuideData['category']; tool: string;
  summary: string; sections: [string,string][]; faq: [string,string];
};

const articles: Story[] = [
  {
    slug: 'how-to-download-instagram-reels', category: 'Instagram', tool: 'instagram-reel-downloader',
    title: 'How to Download Instagram Reels on Your Phone',
    summary: 'Copy a Reel link, check that you have the right video and save an MP4. Learn how a browser download differs from a saved post inside Instagram.',
    sections: [
      ['A bookmark or a local copy?', 'Saving a post in Instagram adds a reference to your collection. You still need access to the post. For a local copy of your own Reel, first check whether your original export is still on your phone. It may have more detail than the uploaded version.'],
      ['Copy the link to one Reel', 'Open the Reel and use the share menu to copy its link. In the Reel downloader, paste the URL and select Continue. Check the thumbnail and duration before choosing MP4. A portrait frame usually has a larger height than width.'],
      ['Keep the file', 'Choose Download and wait for Download File. Save the MP4 and open it from your browser’s download list. Play a few seconds near the end before removing any original footage.'],
    ],
    faq: ['Can I save a private Reel?', 'Downly only processes accessible public media. Ask the creator for an authorized copy if the original requires sign-in.'],
  },
  {
    slug: 'how-to-download-instagram-videos-on-mobile', category: 'Instagram', tool: 'instagram-video-downloader',
    title: 'Save Instagram Videos on iPhone and Android',
    summary: 'Find an Instagram MP4 after a mobile download, move it from Files to Photos on iPhone and check the Downloads folder on Android before trying again.',
    sections: [
      ['Use a standalone browser', 'Copy the public post link with Share. If an in-app browser hides download controls, open Downly in Safari or Chrome, paste the URL and choose Continue. If an MP4 is available, select it, choose Download, then Download File.'],
      ['On iPhone', 'In Files, use Browse to check Downloads under iCloud Drive or On My iPhone. Your browser settings determine the location. Open the movie, tap Share and choose Save Video if the system offers it. Check Photos before deleting the file.'],
      ['On Android', 'Open Downloads from the browser menu or use the Files app. Sort by most recent. If the clip plays there but is missing from your gallery, check the gallery’s device folders or move a copy into Movies.'],
    ],
    faq: ['Why is Save Video unavailable?', 'Verify the file is a complete MP4. An MP3 is audio only and belongs in a file or audio player.'],
  },
  {
    slug: 'how-to-download-youtube-videos-in-mp4', category: 'YouTube', tool: 'youtube-mp4-downloader',
    title: 'How to Download a YouTube Video as an MP4',
    summary: 'Check whether a public YouTube link has a playable MP4. Test both sound and picture, then troubleshoot a silent clip or an audio-only file.',
    sections: [
      ['Start with one video', 'Copy the link using Share under the video. Paste it into the MP4 tool and select Continue. Check the Commons file type. For server formats, choose Try server instead and check the preview if available. If a whole playlist opens, copy the individual video link instead.'],
      ['Select a supported stream', 'Choose MP4 and inspect the dimensions. Larger versions may use separate audio and video streams. Leave the page open while those tracks are prepared. Once Download File appears, select it and wait for the browser to finish saving.'],
      ['Check the saved file', 'Open the local MP4. Jump forward a few seconds to check for motion and sound. If only sound plays, try another player before downloading again. If the original has no sound, changing the output resolution cannot create it.'],
    ],
    faq: ['Can renaming MP3 to MP4 add the picture?', 'No. An MP3 has no video track. Go back to the source and choose a video format.'],
  },
  {
    slug: 'how-to-download-youtube-videos-in-1080p', category: 'YouTube', tool: 'youtube-1080p-downloader',
    title: 'Choosing 720p or 1080p for YouTube Downloads',
    summary: 'Compare 720p and 1080p MP4 options for a YouTube video. Learn to read portrait and landscape dimensions and understand why Full HD can be missing.',
    sections: [
      ['Start with what you need to see', 'For small captions or code on a large screen, compare a 1920 × 1080 version with a 1280 × 720 version. For a talking head on a phone, the smaller file may be sufficient.'],
      ['Check both dimensions', 'Paste the video URL and choose Continue. Under MP4, read the pixel dimensions rather than relying only on the resolution group. A 1080 × 1920 portrait video contains as many pixels as 1920 × 1080. A cropped movie may have a shorter second dimension.'],
      ['If Full HD is unavailable', 'The platform may offer a high resolution for playback without making a compatible video and audio pair accessible. Pick a listed option or use your original export. Increasing playback size will not restore missing detail.'],
    ],
    faq: ['Is a 1080p file always twice as large?', 'No. Frame rate, duration, compression and audio bitrate all affect storage. Use the size estimate when available.'],
  },
  {
    slug: 'how-to-convert-youtube-videos-to-mp3', category: 'Audio', tool: 'youtube-mp3-downloader',
    title: 'How to Save YouTube Audio as an MP3 File',
    summary: 'Choose an MP3 bitrate for your own YouTube recording. Estimate audio file size from duration and bitrate and check the result on a phone or computer.',
    sections: [
      ['Decide whether you need the picture', 'MP3 works for a voice memo or recorded talk. If the speaker refers to diagrams or subtitles, keep the MP4 instead. Check the original for missing audio before converting.'],
      ['Calculate a storage budget', 'Multiply seconds by kilobits per second and divide by 8,000 to estimate decimal megabytes. A 20-minute talk at 128 kbps is about 19.2 MB. At 256 kbps the estimate doubles. A higher target cannot replace detail lost earlier.'],
      ['Save and review', 'Copy the public recording link, paste it into the audio tool and select Continue. Choose MP3 and the target bitrate. Select Download, then Download File. Check the beginning and end of the recording in an audio player.'],
    ],
    faq: ['Will an MP3 preserve subtitles?', 'No. Keep a separate transcript or the video if the spoken words depend on on-screen text.'],
  },
  {
    slug: 'how-to-download-youtube-shorts', category: 'YouTube', tool: 'youtube-shorts-downloader',
    title: 'How to Download YouTube Shorts to Your Phone',
    summary: 'Check a YouTube Short for an available vertical MP4, check its orientation and locate it on your phone. Fix common mistakes when copying a link from the Shorts feed.',
    sections: [
      ['Copy before you swipe', 'Pause on the Short you own or can save. Tap Share on that clip and copy the link. A channel’s Shorts tab points to a list. The link to one clip usually contains /shorts/ followed by an identifier.'],
      ['Check the preview', 'Paste the link into the Shorts tool and choose Continue. If the thumbnail is wrong, clear the field and copy the link again. Choose MP4 to keep the video. For a typical portrait clip the height exceeds the width.'],
      ['Find the MP4', 'Choose Download and then Download File. Open the finished item from your browser. On iPhone use the Files share menu to save a compatible video to Photos. On Android check Downloads in the Files app.'],
    ],
    faq: ['Why do I see bars beside a Short?', 'A tall clip leaves empty space on a wide screen. Rotating the phone upright can help. A border already in the source will remain.'],
  },
  {
    slug: 'why-video-downloads-fail', category: 'Tips', tool: 'video-downloader',
    title: 'Why Video Downloads Fail and What to Check',
    summary: 'Identify whether a video download stopped at the link check, file preparation or browser save step. Learn when to retry and when to ask for the original.',
    sections: [
      ['The link fails immediately', 'Open the original link without signing in. Confirm it leads to one public video and remove any copied caption. Photos, private posts, restricted videos and clips longer than one hour are outside the supported workflow.'],
      ['The preview works but preparation stops', 'A successful preview only confirms that metadata was available. The media can become unavailable or processing can time out. Try one smaller listed format. If the platform limits requests, wait instead of repeatedly submitting the same URL.'],
      ['The file was ready but is gone', 'Check your browser’s download list and available storage. Completed job links expire after 30 minutes. Create a fresh job if the link has expired. When reporting an error, give the platform, browser and failing step without posting private links.'],
    ],
    faq: ['Does clearing history renew a link?', 'No. It removes local history entries. The server manages temporary jobs separately.'],
  },
];

export const GUIDES_DATA: Record<string, GuideData> = Object.fromEntries(
  articles.map(({slug, title, summary, sections, category, faq, tool}) => [slug, {
    slug, title, h1: title, summary: tool.startsWith('youtube') ? 'Most YouTube links have no downloadable match. Server conversions can be unavailable. '+summary : summary, metaDescription: summary, category,
    modifiedDate: slug === 'why-video-downloads-fail' ? '2026-12-29' : '2027-01-01',
    readTime: '1 min read', relatedToolSlug: tool,
    sections: sections.map(([heading, text]) => ({ heading, content: [text] })),
    steps: category === 'Tips' ? undefined : SEO_TOOLS[tool].steps.map(step => ({
      name: step.title, text: step.description.replace('field above', 'downloader'),
    })),
    faqs: [{ question: faq[0], answer: faq[1] }],
  }])
);

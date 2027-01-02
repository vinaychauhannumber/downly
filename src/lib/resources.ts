import { tools } from '@/pdf/catalog';
import { SEO_TOOLS } from './seo-data';
import { GUIDES_DATA } from './guides-data';
import { INFO } from './info';

export const hubs: Record<string, string[]> = {
  'supported-sites': [
    'Supported sites',
    'Which video links does Downly accept?',
    'Downly checks Instagram and YouTube links. Compare verified downloads, conditional formats and unsupported sources before pasting a URL.',
  ],
  'all-tools': [
    'All tools',
    'Video and PDF tools by task',
    'Choose a video link checker, online PDF converter, editor or document workflow. Browse tools by the result you need.',
  ],
  sitemap: [
    'Site map',
    'Downly site map',
    'Find a Downly page by name, from video and PDF tools to step-by-step tutorials, support and privacy information.',
  ],
  faq: [
    'FAQ',
    'Downly questions and answers',
    'Find quick answers about saving videos on phones, working with PDF files, download permissions and temporary storage.',
  ],
  help: [
    'Help',
    'Troubleshoot a download or PDF',
    'Find the step that failed, recover a missing download or diagnose a blank PDF result before contacting Downly.',
  ],
  blog: [
    'Blog',
    'Practical video and PDF guides',
    'Compare video formats, choose a PDF conversion method and check file quality with practical examples from Downly.',
  ],
};

export const platforms = [
  [
    'Instagram Reels',
    'Public /reel/ link',
    'MP4 with audio worked in an earlier test. A later check hit a server rate limit. If this happens, wait before retrying.',
    'instagram-reel-downloader',
  ],
  [
    'Instagram posts',
    'Single public /p/ video',
    'Link recognised. File availability depends on source access. Albums and Stories are unsupported.',
    'instagram-video-downloader',
  ],
  [
    'YouTube',
    'Watch or youtu.be link',
    'Verified public-domain copies on Wikimedia Commons up to 100 MB. The server often cannot retrieve ordinary uploads.',
    'youtube-video-downloader',
  ],
  [
    'YouTube Shorts',
    'Single /shorts/ link',
    'Checks the video ID. No separate Shorts transfer verified. A matching copy is uncommon.',
    'youtube-shorts-downloader',
  ],
];

export const questions = [
  [
    'How does Downly work?',
    'Video tools check a public link and show available files. PDF tools process documents inside the browser on your device.',
  ],
  [
    'How do I download a YouTube video by link?',
    'Paste the share URL and choose Continue. If a matching public-domain copy appears, check its source and licence, prepare the file and save it. Most uploads have no match. For your own uploads, try YouTube Studio.',
  ],
  [
    'How do I save an Instagram Reel?',
    'Copy the public Reel link with permission, paste it into the downloader and choose Continue. Check the preview, choose an available MP4 and save the prepared file.',
  ],
  [
    'How can I download Facebook videos?',
    'Downly cannot process Facebook links. Look for an export option for your own videos or ask the owner for a copy.',
  ],
  [
    'Can I download HD or 4K video?',
    'Server options can include 720p or 1080p when available. There is no 4K selector. A Commons copy keeps its listed format and dimensions.',
  ],
  [
    'Where do downloads go on Android?',
    'Open Downloads in your browser, then tap the filename. If the file is missing, check available storage and whether the transfer finished.',
  ],
  [
    'How do I save a video on iPhone?',
    'Open the download in Files. For a compatible video, tap Share and choose Save Video to add it to Photos.',
  ],
  [
    'Is Downly free to use without installation?',
    'Yes. The web tools work without payment, a Downly account or an installed Downly app. Some PDF features need additional browser downloads.',
  ],
  [
    'Is it safe to paste a private URL?',
    'No. Submit only authorised public links. Source links can contain private tokens. Downly requires the originating browser’s cookie to open a temporary server download.',
  ],
  [
    'How long does Downly store my uploaded files?',
    'PDF processing stays in this browser. Server video links expire after 30 minutes. Cleanup runs separately and clearing history only clears local entries.',
  ],
  [
    'How do I edit PDF text online?',
    'Open PDF Editor, select editable text and review the spacing after replacement. For a scan, first check the words with OCR. Save a separate copy.',
  ],
  [
    'How can I merge PDF files?',
    'Add documents to Merge PDF, move them into reading order and combine them. Check the page at each join before sharing.',
  ],
  [
    'How can I reduce PDF size?',
    'Start with gentle compression and compare the output size with the original. Check small text and signatures before choosing a stronger setting.',
  ],
  [
    'How do I convert PDF to Word?',
    'Select PDF to Word for selectable text. If a page is a scan, recognise the words first. Review tables and line breaks in the Word file.',
  ],
].map(([question, answer]) => ({ question, answer }));

type Post = {
  title: string;
  intro: string;
  updated: string;
  rows: string[][];
  sections: string[][];
  links: string[];
};
export const posts: Record<string, Post> = {
  'mp4-vs-webm': {
    title: 'MP4 vs WebM on a phone or computer',
    intro:
      'Choose a file your destination can open. A smaller WebM that plays in a browser may still fail in a presentation app that expects MP4.',
    updated: '2027-01-01',
    rows: [
      ['Task', 'First choice', 'Check'],
      [
        'Share a phone clip',
        'MP4 if offered',
        'Preview it in the receiving app',
      ],
      [
        'Keep a Commons original',
        'Listed WebM, OGV or MP4',
        'Save the credits with the file',
      ],
      [
        'Read small captions',
        'Compare actual dimensions',
        'Pause at the smallest text',
      ],
    ],
    sections: [
      [
        'Test both tracks',
        'The extension describes a container. A player may understand the audio inside it and still show a blank picture. Play a few seconds at the start and near the end in the app you will actually use. Renaming .webm to .mp4 leaves the tracks unchanged.',
      ],
      [
        'Estimate storage before choosing HD',
        'A three-minute clip averaging 4 megabits per second needs about 90 MB before overhead. Multiply 180 seconds by 4 and divide by eight to convert bits to bytes. Two 720p clips can differ substantially in size because bitrate varies.',
      ],
      [
        'Find the file after saving',
        'On Android, start with browser Downloads. On iPhone, check Files before Photos. On a PC or Mac, use the browser download list to reveal the file in its folder. If playback fails everywhere, compare the saved size with the listed size before retrying.',
      ],
    ],
    links: [
      'video-downloader',
      'supported-sites',
      'guides/why-video-downloads-fail',
    ],
  },
  'compress-a-scanned-pdf': {
    title: 'How to compress a scanned PDF without losing fine print',
    intro:
      'Keep the original and compare one difficult page at the same zoom before and after compression. Small digits usually reveal damage before headings do.',
    updated: '2027-01-01',
    rows: [
      ['Problem', 'Try first', 'Inspect'],
      ['Faint receipts', 'Gentle compression', 'Decimal points and dates'],
      [
        'Large photo pages',
        'Stronger compression on a copy',
        'Faces and edges',
      ],
      [
        'Digital forms',
        'Check the original size',
        'Fields and selectable text',
      ],
    ],
    sections: [
      [
        'Set a practical size target',
        'For a 12 MB scan and an 8 MB upload limit, you need to remove just over a third of the bytes. Choose the lightest preset that gets below the limit. Recommended and high rebuild pages as images, removing selectable text and interactive fields. If the result grows, keep the original.',
      ],
      [
        'Check one page before repeating',
        'Pick a page with a stamp, handwritten note or faint figure. Open both files at 200% and compare a known value like 8.03. Check whether a search for a word still reaches the same page.',
      ],
      [
        'When splitting is better',
        'If the recipient accepts multiple files, split at section boundaries. For a cover sheet plus two appendices, include the cover once and label each part with its original page range. Keep signed originals intact.',
      ],
    ],
    links: ['compress-pdf', 'split-pdf', 'ocr-pdf'],
  },
  'pdf-to-word-or-edit': {
    title: 'Edit a PDF or convert it to Word?',
    intro:
      'Edit in place for a short correction. Convert to Word when paragraphs need to move. A scanned page needs text recognition before either approach can reuse the words.',
    updated: '2027-01-01',
    rows: [
      ['Need', 'Start with', 'Check'],
      ['Correct one label', 'PDF Editor', 'Font and line width'],
      ['Rewrite a report', 'PDF to Word', 'Reading order and tables'],
      ['Reuse a paper letter', 'OCR PDF', 'Names and numbers'],
    ],
    sections: [
      [
        'Try a one-line test',
        'Select a sentence and copy it to a local text editor. If the letters are garbled, the file may use a custom encoding. If only the page image selects, try OCR. Compare the recognised sentence against the image.',
      ],
      [
        'Check the longest replacement',
        'Changing May to September can push a date into the next column. Zoom in and inspect neighbouring words. For repeated layout changes, edit the source document if you have it or rebuild the paragraphs in Word.',
      ],
      [
        'Protect the working copy',
        'Downly processes the document in your browser. Save the result before closing the tab, open it again and check page count and line breaks. A shape drawn over a name may leave searchable text underneath. Do not rely on annotation for redaction.',
      ],
    ],
    links: ['pdf-editor', 'pdf-to-word', 'word-to-pdf', 'ocr-pdf', 'privacy'],
  },
};

const link = (slug: string, name: string) => ({ name, url: '/' + slug });
export const sections = {
  'Video tools': Object.values(SEO_TOOLS).map((t) => link(t.slug, t.h1)),
  'PDF tools': tools.map((t) => link(t.slug, t.name)),
  Articles: Object.entries(posts).map(([s, p]) => link('blog/' + s, p.title)),
  'Video guides': Object.values(GUIDES_DATA).map((t) =>
    link('guides/' + t.slug, t.title),
  ),
  Explore: [
    link('', 'Home'),
    link('pdf-tools', 'PDF tools by category'),
    link('guides', 'Guides'),
    ...Object.entries(hubs).map(([s, h]) => link(s, h[0])),
  ],
  Information: Object.entries(INFO).map(([s, t]) => link(s, t.label)),
};
export const pages = Object.values(sections).flat();

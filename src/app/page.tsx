import { Popular } from '@/pdf/Cards';
import Link from 'next/link';
import { pageMeta } from '@/lib/site-config';
import { Header } from '@/components/Header';
import { HomeDownloader } from '@/components/HomeDownloader';
import { Footer } from '@/components/Footer';
import { StructuredData } from '@/components/StructuredData';
import { Plus } from 'lucide-react';

const description = 'Edit, merge and compress PDFs in your browser for free. Check YouTube links for public-domain copies or check availability for authorised Instagram videos.';
export const metadata = pageMeta('/', 'Online Video Downloader & Free PDF Editor', description);

const homepageFaqs = [
  {
    question: 'What is Downly?',
    answer: 'Downly is a free website for working with PDFs and saving supported videos. It runs in your browser without a Downly account.',
    links: [{ href: '/pdf-tools', label: 'Browse PDF tools' }],
  },
  {
    question: 'How do I edit a PDF without uploading it to a server?',
    answer: 'Open PDF Editor, choose a file on your device, select the text you want to change and download the edited copy. Downly processes your PDF in this browser. If the text is part of a scanned image, run OCR first and review the recognized words.',
    links: [{ href: '/pdf-editor', label: 'PDF Editor' }, { href: '/ocr-pdf', label: 'OCR for scanned PDFs' }],
  },
  {
    question: 'Can Downly download every YouTube video?',
    answer: 'No. Continue checks Wikimedia Commons for a public-domain copy that credits the same YouTube video. For a match up to 100 MB, select Prepare download and save the verified file in its listed format. The separate server option depends on source availability.',
  },
  {
    question: 'Which links can I use?',
    links: [{href:'/supported-sites',label:'Check supported sites'}],
    answer: 'Paste a public YouTube video, Short, Instagram Reel or video post. Private posts and videos that require a login are unavailable.',
  },
  {
    question: 'How do I save just the audio?',
    answer: 'For a YouTube link, select Try server instead. If audio is available, choose MP3, pick a bitrate and download the file.',
  },
  {
    question: 'Why is 1080p sometimes missing?',
    answer: 'Available resolutions depend on the original upload and the versions the platform makes available.',
  },
  {
    question: 'Where are my downloads saved?',
    answer: 'Check your browser’s downloads list or the Downloads folder on your device.',
  },
  {
    links: [
      { href: '/guides/how-to-download-instagram-reels', label: 'Reels guide' },
      { href: '/guides/how-to-download-youtube-shorts', label: 'Shorts guide' },
    ],
    question: 'How do I download Instagram Reels and YouTube Shorts?',
    answer: 'Open the Reel or Short, use Share to copy its link and paste it above. Select Continue and follow the available download options. For a public-domain match, check the source, format and license before saving.',
  },
  {
    question: 'Can I use Downly on a phone or laptop?',
    answer: 'Use a browser on Android, iPhone or a computer. No Downly app, account or payment is required. On iPhone, open the MP4 in Files and use Share → Save Video if available. On Android, look in Downloads.',
  },
  {
    links: [{ href: '/guides/why-video-downloads-fail', label: 'Troubleshoot downloads' }],
    question: 'Why did my video download fail?',
    answer: 'Check that the link opens one public video no longer than an hour. If the service is busy, wait before retrying. Try a smaller listed resolution if preparation stalls.',
  },
  {
    question: 'Does Downly keep my links?',
    answer: 'The public-domain lookup sends the YouTube video ID to Wikimedia Commons. Server downloads send your URL to Downly. This browser keeps up to 15 completed jobs in local history. Clear History removes those entries. Temporary file links expire after 30 minutes.',
  },
  {
    question: 'Which videos may I download?',
    answer: 'Save only content you own or have permission to download. Follow applicable law and the source platform’s terms. A public link alone does not grant reuse rights.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#101112] font-[family-name:var(--font-geist-sans)] text-neutral-100 selection:bg-emerald-300 selection:text-black">
      <StructuredData
        appName="Downly"
        application
        appDescription={description}
        appUrl="/"
        faqItems={homepageFaqs}
      />
      <Header />
      <main>
        <section aria-labelledby="title" className="pt-16 pb-14 sm:pt-28 sm:pb-24">
          <div className="mb-8 px-5 text-center">
            <h1 id="title" className="text-[clamp(2rem,6vw,3.5rem)] font-semibold leading-tight tracking-[-0.05em]">
              Video downloader
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-base text-neutral-400 sm:text-lg">
              Check a <Link prefetch={false} href="/youtube-video-downloader" className="hover:underline">YouTube</Link> or <Link prefetch={false} href="/instagram-video-downloader" className="hover:underline">Instagram video</Link> link for available downloads.
            </p>
          </div>
          <HomeDownloader />
        </section>
        <Popular />
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-8 px-5 pb-16">
          <h2 className="mb-4 text-xl font-semibold tracking-tight">Common questions</h2>
          {homepageFaqs.map(({ question, answer, links }) => (
            <details key={question} className="group border-t border-white/10 last:border-b">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[15px] text-neutral-200 hover:text-white [&::-webkit-details-marker]:hidden">
                {question}
                <Plus aria-hidden="true" className="size-4 shrink-0 text-neutral-400 group-open:rotate-45" />
              </summary>
              <p className="max-w-prose pb-5 text-[15px] leading-relaxed text-neutral-400">
                {answer}
                {links?.map(link => (
                  <Link prefetch={false} key={link.href} className="ml-2 underline" href={link.href}>{link.label}</Link>
                ))}
              </p>
            </details>
          ))}
        </section>
      </main>
      <Footer />
    </div>
  );
}

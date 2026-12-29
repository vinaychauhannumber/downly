import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { HomeDownloader } from '@/components/HomeDownloader';
import { Footer } from '@/components/Footer';
import { StructuredData } from '@/components/StructuredData';
import { AdBanner } from '@/components/AdBanner';
import { Plus } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Free YouTube Video & Instagram Reels Downloader – Downly',
  description:
    'Download YouTube videos in 1080p Full HD MP4 or convert to 320kbps MP3 audio. Save Instagram Reels and videos in HD. 100% free, no watermark, no login.',
  alternates: {
    canonical: 'https://downly.co.uk',
  },
  openGraph: {
    title: 'Free YouTube Video & Instagram Reels Downloader – Downly',
    description:
      'Download YouTube videos in 1080p MP4 or 320kbps MP3. Save Instagram Reels in HD. Free, fast, no watermark.',
    url: 'https://downly.co.uk',
    siteName: 'Downly',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Downly – Free YouTube Video & Instagram Reels Downloader',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free YouTube Video & Instagram Reels Downloader – Downly',
    description:
      'Download YouTube videos in 1080p MP4 or 320kbps MP3. Save Instagram Reels in HD. Free, fast, no watermark.',
    creator: '@downly',
  },
};

const homepageFaqs = [
  {
    question: 'Which links can I use?',
    answer: 'Paste a public YouTube video, Short, Instagram Reel or video post. Private posts and videos that require a login are unavailable.',
  },
  {
    question: 'How do I save just the audio?',
    answer: 'Paste the link and select Continue. Choose MP3, pick a bitrate and download the file.',
  },
  {
    question: 'Why is 1080p sometimes missing?',
    answer: 'Available resolutions depend on the original upload and the versions the platform makes available.',
  },
  {
    question: 'Where are my downloads saved?',
    answer: 'Check your browser’s downloads list or the Downloads folder on your device.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#101112] font-[family-name:var(--font-geist-sans)] text-neutral-100 selection:bg-emerald-300 selection:text-black">
      <StructuredData
        appName="Downly"
        appDescription="Download public YouTube and Instagram videos as MP4 or MP3."
        appUrl="https://downly.co.uk"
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
              Save a YouTube or Instagram video as MP4 or MP3.
            </p>
          </div>
          <HomeDownloader />
        </section>
        <AdBanner slot="1000000001" format="horizontal" />
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-8 px-5 pb-16">
          <h2 className="mb-4 text-xl font-semibold tracking-tight">Common questions</h2>
          {homepageFaqs.map(({ question, answer }) => (
            <details key={question} className="group border-t border-white/10 last:border-b">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[15px] text-neutral-200 hover:text-white [&::-webkit-details-marker]:hidden">
                {question}
                <Plus aria-hidden="true" className="size-4 shrink-0 text-neutral-400 group-open:rotate-45" />
              </summary>
              <p className="max-w-prose pb-5 text-[15px] leading-relaxed text-neutral-400">{answer}</p>
            </details>
          ))}
        </section>
        <AdBanner slot="1000000002" format="horizontal" />
      </main>
      <Footer />
    </div>
  );
}

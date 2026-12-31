import Link from 'next/link';
import { Download } from 'lucide-react';

const toolButton = 'whitespace-nowrap rounded-lg bg-emerald-300 px-3 py-2 font-semibold text-[#10231d] hover:bg-emerald-200';

export function Header() {
  return (
    <header className="border-b border-white/10 bg-[#101112]">
      <nav aria-label="Main" className="mx-auto flex min-h-17 max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 text-sm text-neutral-300 sm:gap-4 sm:px-8 md:gap-8">
        <Link prefetch={false} href="/" className="mr-auto flex items-center gap-2 text-xl font-bold tracking-tight text-white">
          <Download aria-hidden="true" className="size-6 text-emerald-300" strokeWidth={2.6} />
          Downly
        </Link>
        {/* Use full navigations so the editor's script policy stays on its own page. */}
        <div className="order-last flex w-full items-center justify-center gap-3 sm:order-none sm:w-auto sm:gap-4 md:gap-8">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className={toolButton} href="/#downloader">
            Video Downloader
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className={toolButton} href="/pdf-editor">PDF Editor</a>
        </div>
        <Link prefetch={false} className="hover:text-white" href="/#tools">Tools</Link>
        <Link prefetch={false} className="hover:text-white" href="/guides">Guides</Link>
        <Link prefetch={false} className="hover:text-white" href="/#faq">FAQ</Link>
      </nav>
    </header>
  );
}

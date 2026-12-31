import Link from 'next/link';
import { Download } from 'lucide-react';

export function Header() {
  return (
    <header className="border-b border-white/10 bg-[#101112]">
      <nav aria-label="Main" className="mx-auto flex h-17 max-w-5xl items-center gap-3 px-3 text-sm text-neutral-300 sm:gap-8 sm:px-8">
        <Link prefetch={false} href="/" className="mr-auto flex items-center gap-2 text-xl font-bold tracking-tight text-white">
          <Download aria-hidden="true" className="size-6 text-emerald-300" strokeWidth={2.6} />
          Downly
        </Link>
        {/* Load the editor in a fresh document with its own script policy. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="whitespace-nowrap text-emerald-300 hover:text-white" href="/pdf-editor">PDF Editor</a>
        <Link prefetch={false} className="hover:text-white" href="/#tools">Tools</Link>
        <Link prefetch={false} className="hover:text-white" href="/guides">Guides</Link>
        <Link prefetch={false} className="hover:text-white" href="/#faq">FAQ</Link>
      </nav>
    </header>
  );
}

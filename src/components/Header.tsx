'use client';

import { useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { Download } from 'lucide-react';

const linkGroups = [
  [
    { href: '/#downloader', label: 'Video Downloader' },
    { href: '/pdf-editor', label: 'PDF Editor' },
  ],
  [
    { href: '/#tools', label: 'Tools' },
    { href: '/guides', label: 'Guides' },
    { href: '/#faq', label: 'FAQ' },
  ],
];

function subscribeToHash(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

export function Header() {
  const path = usePathname();
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => '');
  const current = path === '/' ? '/' + (hash || '#downloader')
    : path.startsWith('/guides/') ? '/guides' : path;

  return (
    <header className="border-b border-white/10 bg-[#101112]">
      <nav aria-label="Main" className="mx-auto flex min-h-17 max-w-5xl flex-col items-center gap-y-1 px-3 py-2 text-sm text-neutral-300 sm:flex-row sm:justify-between sm:px-8">
        {/* Native navigation keeps the PDF editor's script policy scoped to its page. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
          <Download aria-hidden="true" className="size-6 text-emerald-300" strokeWidth={2.6} />
          Downly
        </a>
        <div className="flex flex-wrap items-center justify-center gap-x-4 md:gap-x-8">
          {linkGroups.map(group => (
            <div key={group[0].href} className="flex items-center gap-x-[inherit]">
              {group.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  aria-current={href === current ? (hash && path === '/' ? 'location' : 'page') : undefined}
                  className="whitespace-nowrap py-2 transition-colors duration-200 hover:text-emerald-300 [&[aria-current]]:text-emerald-300 motion-reduce:transition-none"
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </div>
      </nav>
    </header>
  );
}

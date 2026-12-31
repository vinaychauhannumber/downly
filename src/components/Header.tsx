'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { Download, Menu, X } from 'lucide-react';

const links = [
  { href: '/#downloader', label: 'Video Downloader' },
  { href: '/pdf-editor', label: 'PDF Editor' },
  { href: '/#tools', label: 'Tools' },
  { href: '/guides', label: 'Guides' },
  { href: '/#faq', label: 'FAQ' },
];

function subscribeToHash(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

export function Header() {
  const [open, setOpen] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 40rem)');
    function close() {
      setOpen(false);
    }
    function closeOutside(event: Event) {
      if (!nav.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        close();
        toggle.current?.focus();
      }
    }
    desktop.addEventListener('change', close);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      desktop.removeEventListener('change', close);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const path = usePathname();
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => '');
  const current = path === '/' ? '/' + (hash || '#downloader')
    : path.startsWith('/guides/') ? '/guides' : path;

  return (
    <header className="border-b border-white/10 bg-[#101112]">
      <nav ref={nav} aria-label="Main" className="relative mx-auto flex min-h-17 max-w-5xl items-center justify-between px-3 py-2 text-sm text-neutral-300 sm:px-8">
        {/* Native navigation keeps the PDF editor's script policy scoped to its page. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
          <Download aria-hidden="true" className="size-6 text-emerald-300" strokeWidth={2.6} />
          Downly
        </a>
        <button
          ref={toggle}
          type="button"
          className="flex size-11 items-center justify-center text-white hover:text-emerald-300 sm:hidden"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          aria-controls="main-links"
          onClick={() => setOpen(value => !value)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <div
          id="main-links"
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full z-50 flex-col border-y border-white/10 bg-[#101112] px-3 py-2 shadow-lg sm:static sm:flex sm:flex-row sm:items-center sm:gap-4 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none md:gap-8`}
        >
          {links.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={href === current ? (hash && path === '/' ? 'location' : 'page') : undefined}
              className="whitespace-nowrap py-3 transition-colors duration-200 hover:text-emerald-300 [&[aria-current]]:text-emerald-300 motion-reduce:transition-none sm:py-2"
            >
              {label}
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}

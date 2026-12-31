'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { BookOpen, CircleHelp, Download, FilePenLine, Film, LayoutGrid, Menu, X } from 'lucide-react';
import styles from './Header.module.css';

const links = [
  { href: '/#downloader', label: 'Video Downloader', icon: Film },
  { href: '/pdf-editor', label: 'PDF Editor', icon: FilePenLine },
  { href: '/#tools', label: 'Tools', icon: LayoutGrid },
  { href: '/guides', label: 'Guides', icon: BookOpen },
  { href: '/#faq', label: 'FAQ', icon: CircleHelp },
];

function subscribeToHash(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

export function Header() {
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 40rem)');
    function close() {
      drawer.current?.close();
    }
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  const path = usePathname();
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => '');
  const current = path === '/' ? '/' + (hash || '#downloader')
    : path.startsWith('/guides/') ? '/guides' : path;

  const renderLinks = (mobile = false) => links.map(({ href, label, icon: Icon }) => (
    <a
      key={href}
      href={href}
      onClick={() => drawer.current?.close()}
      aria-current={href === current ? (hash && path === '/' ? 'location' : 'page') : undefined}
      className="max-sm:flex max-sm:items-center max-sm:gap-3 whitespace-nowrap py-3 transition-colors duration-200 hover:text-emerald-300 [&[aria-current]]:text-emerald-300 motion-reduce:transition-none sm:py-2"
    >
      {mobile && <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.8} />}
      {label}
    </a>
  ));

  return (
    <header className="border-b border-white/10 bg-[#101112]">
      <nav aria-label="Main" className="relative mx-auto flex min-h-17 max-w-5xl items-center justify-between px-3 py-2 text-sm text-neutral-300 sm:px-8">
        {/* Native navigation keeps the PDF editor's script policy scoped to its page. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
          <Download aria-hidden="true" className="size-6 text-emerald-300" strokeWidth={2.6} />
          Downly
        </a>
        <button
          type="button"
          className="flex size-11 items-center justify-center text-white hover:text-emerald-300 sm:hidden"
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => {
            drawer.current?.showModal();
            setOpen(true);
          }}
        >
          <Menu aria-hidden="true" />
        </button>
        <div className="hidden sm:flex sm:items-center sm:gap-4 md:gap-8">
          {renderLinks()}
        </div>
        <dialog
          ref={drawer}
          id="mobile-navigation"
          aria-label="Navigation"
          className={styles.drawer}
          onClose={() => setOpen(false)}
          onClick={event => {
            if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) {
              event.currentTarget.close();
            }
          }}
        >
          <div className="flex min-h-17 items-center justify-between border-b border-white/10 pl-5 pr-3 text-white">
            <span className="text-base font-semibold">Menu</span>
            <button
              type="button"
              aria-label="Close navigation"
              className="flex size-11 items-center justify-center hover:text-emerald-300"
              onClick={() => drawer.current?.close()}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-col px-5 py-3">{renderLinks(true)}</div>
        </dialog>
      </nav>
    </header>
  );
}

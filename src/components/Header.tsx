'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  ChevronDown,
  CircleHelp,
  Download,
  FilePenLine,
  Files,
  Film,
  LayoutGrid,
  Menu,
  X,
} from 'lucide-react';
import { categories, tools } from '@/pdf/catalog';
import styles from './Header.module.css';

const links = [
  { href: '/#downloader', label: 'Video Downloader', icon: Film },
  { href: '/pdf-editor', label: 'PDF Editor', icon: FilePenLine },
  { href: '/pdf-tools', label: 'PDF Tools', icon: Files },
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

  const menu = useRef<HTMLDivElement>(null);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    const outside = (e: Event) => {
      if (!menu.current?.contains(e.target as Node)) expand(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, []);
  const path = usePathname();
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => '',
  );
  const current =
    path === '/'
      ? '/' + (hash || '#downloader')
      : path.startsWith('/guides/')
        ? '/guides'
        : path !== '/pdf-editor' && tools.some((t) => '/' + t.slug === path)
          ? '/pdf-tools'
          : path;

  const itemStyle =
    'whitespace-nowrap py-3 transition-colors duration-200 hover:text-emerald-300 [&[aria-current]]:text-emerald-300 motion-reduce:transition-none sm:py-2';
  const renderLinks = (mobile = false) =>
    links.map(({ href, label, icon: Icon }) => {
      const link = (
        <a
          key={href}
          href={href}
          onClick={() => drawer.current?.close()}
          aria-current={
            href === current
              ? hash && path === '/'
                ? 'location'
                : 'page'
              : undefined
          }
          className={itemStyle + ' flex items-center gap-3'}
        >
          {mobile && <Icon aria-hidden className="size-5" strokeWidth={1.8} />}
          {label}
        </a>
      );
      if (href !== '/pdf-tools') return link;
      const shown = mobile ? open && expanded : !open && expanded;
      const id = mobile ? 'mobile-tools' : 'desktop-tools';
      return (
        <div
          key={href}
          ref={mobile === open ? menu : undefined}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && shown) {
              e.preventDefault();
              expand(false);
              e.currentTarget.querySelector('button')?.focus();
            }
          }}
        >
          <div className="flex items-center justify-between">
            {link}
            <button
              type="button"
              aria-label="PDF tool categories"
              aria-expanded={shown}
              aria-controls={id}
              onClick={() => expand(!expanded)}
              className="cursor-pointer p-3 hover:text-emerald-300 sm:px-1"
            >
              <ChevronDown size={16} className={shown ? 'rotate-180' : ''} />
            </button>
          </div>
          <div
            hidden={!shown}
            id={id}
            className="border-white/10 bg-[#101112] pb-4 sm:absolute sm:inset-x-4 sm:top-full sm:z-50 sm:max-h-[80dvh] sm:overflow-auto sm:rounded-xl sm:border sm:p-5 sm:shadow-xl"
          >
            {/* Full document navigation restores the destination security policy. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              className="block py-2 font-semibold text-emerald-300"
              href="/pdf-tools"
            >
              View All PDF Tools →
            </a>
            <div className="columns-1 gap-6 sm:columns-3 lg:columns-4">
              {categories.map((c, i) => (
                <div key={c} className="break-inside-avoid py-2">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    {c}
                  </p>
                  {tools
                    .filter((t) => t.group === i)
                    .map((t) => (
                      <a
                        key={t.slug}
                        className={
                          'block py-1.5 hover:text-emerald-300 ' +
                          (path === '/' + t.slug ? 'text-emerald-300' : '')
                        }
                        href={'/' + t.slug}
                      >
                        {t.name}
                      </a>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    });
  return (
    <header className="border-b border-white/10 bg-[#101112]">
      <nav
        aria-label="Main"
        className="relative mx-auto flex min-h-17 max-w-5xl items-center justify-between px-3 py-2 text-sm text-neutral-300 lg:px-8"
      >
        {/* Native navigation keeps the PDF editor's script policy scoped to its page. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/"
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-white"
        >
          <Download
            aria-hidden="true"
            className="size-6 text-emerald-300"
            strokeWidth={2.6}
          />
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
        <div className="hidden sm:flex sm:items-center sm:gap-3 md:gap-6 lg:gap-8">
          {renderLinks()}
        </div>
        <dialog
          ref={drawer}
          id="mobile-navigation"
          aria-label="Navigation"
          className={styles.drawer}
          onClose={() => {
            setOpen(false);
            expand(false);
          }}
          onClick={(event) => {
            if (
              event.target === event.currentTarget &&
              event.clientX < event.currentTarget.getBoundingClientRect().left
            ) {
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

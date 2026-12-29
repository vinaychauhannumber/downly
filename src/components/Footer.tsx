import Link from 'next/link';
import { SEO_TOOLS } from '@/lib/seo-data';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#101112] text-sm text-neutral-400">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <details id="tools" className="group scroll-mt-6 border-b border-white/10 py-5" open>
          <summary className="cursor-pointer font-medium text-neutral-200">All tools</summary>
          <nav aria-label="Download tools" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.values(SEO_TOOLS).map(tool => (
              <Link key={tool.slug} href={'/' + tool.slug} className="hover:text-white">{tool.h1}</Link>
            ))}
          </nav>
        </details>
        <div className="flex items-center gap-5 py-6">
          <span className="mr-auto">© {new Date().getFullYear()} Downly</span>
          <Link href="/guides" className="hover:text-white">Guides</Link>
          <a href="https://github.com/vinaychauhannumber/downly" className="hover:text-white">GitHub</a>
        </div>
      </div>
    </footer>
  );
}

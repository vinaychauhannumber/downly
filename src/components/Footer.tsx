import { INFO } from '@/lib/info';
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
              <Link prefetch={false} key={tool.slug} href={'/' + tool.slug} className="hover:text-white">{tool.h1}</Link>
            ))}
          </nav>
        </details>
        <nav aria-label="Site information" className="flex flex-wrap gap-x-5 gap-y-2 pt-5">
          {Object.entries({'all-tools':'All tools','supported-sites':'Supported sites',blog:'Blog',faq:'FAQ',help:'Help',sitemap:'Site map'}).map(([slug,name])=><Link prefetch={false} key={slug} href={'/'+slug} className="hover:text-white">{name}</Link>)}
          {Object.entries(INFO).map(([slug, item]) => (
            <Link prefetch={false} key={slug} href={'/' + slug} className="hover:text-white">{item.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-5 py-6">
          <span className="mr-auto">© {new Date().getFullYear()} Downly</span>
          <Link prefetch={false} href="/guides" className="hover:text-white">Guides</Link>
          <a href="https://github.com/vinaychauhannumber/downly" className="hover:text-white">GitHub</a>
        </div>
      </div>
    </footer>
  );
}

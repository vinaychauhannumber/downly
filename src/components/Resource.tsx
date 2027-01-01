import Link from 'next/link';
import {
  pages,
  sections,
  hubs,
  posts,
  platforms,
  questions,
} from '@/lib/resources';
import { Header } from './Header';
import { Footer } from './Footer';
import { StructuredData } from './StructuredData';
import { Breadcrumbs } from './Breadcrumbs';

// A full navigation applies the document tool's isolated response headers.
function ToolLink({ slug, label }: { slug: string; label: string }) {
  return <a href={'/' + slug}>{label}</a>;
}
function Comparison({ rows }: { rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {rows[0].map((h) => (
              <th className="p-3 text-white" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row) => (
            <tr className="border-t border-white/15" key={row[0]}>
              {row.map((v, i) => (
                <td className="p-3 align-top" key={i}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Resource({ slug }: { slug: string }) {
  const post = posts[slug];
  const [label, title, intro] = post
    ? [post.title, post.title, post.intro]
    : hubs[slug];
  const url = (post ? '/blog/' : '/') + slug;
  const crumbs = [
    ...(post ? [{ name: 'Blog', url: '/blog' }] : []),
    { name: label, url },
  ];
  const faq = slug === 'faq' ? questions : undefined;
  const groups = Object.entries(sections).filter(
    ([name]) =>
      slug === 'sitemap' ||
      (slug === 'blog' && ['Articles', 'Video guides'].includes(name)) ||
      (slug === 'all-tools' && name.endsWith('tools')),
  );
  const related =
    post?.links ??
    (slug === 'supported-sites'
      ? platforms.map((row) => row[3])
      : [
          'video-downloader',
          'pdf-tools',
          'supported-sites',
          'blog',
          'contact',
        ]);
  const items = groups
    .flatMap(([, links]) => links)
    .filter((t) => t.url !== url);
  return (
    <div className="min-h-screen bg-[#101112] text-neutral-300">
      <StructuredData
        appUrl={url}
        appName={title}
        appDescription={intro}
        breadcrumbs={crumbs}
        faqItems={faq}
        items={items.length ? items : undefined}
        article={
          post ? { headline: title, dateModified: post.updated } : undefined
        }
      />
      <Header />
      <Breadcrumbs items={crumbs} />
      <main className="mx-auto max-w-4xl space-y-8 px-5 py-12 leading-relaxed [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-white [&_p_a]:underline [&_a]:text-emerald-300 hover:[&_a]:underline">
        <h1 className="text-4xl font-bold tracking-tight text-white">
          {title}
        </h1>
        <p className="text-lg">{intro}</p>
        {post && (
          <article className="space-y-7">
            <p>
              By <Link href="/about">Downly</Link> · Updated{' '}
              <time dateTime={post.updated}>{post.updated}</time>
            </p>
            <Comparison rows={post.rows} />
            {post.sections.map(([name, text]) => (
              <section key={name}>
                <h2>{name}</h2>
                <p>{text}</p>
              </section>
            ))}
          </article>
        )}
        {faq && (
          <section id="faq">
            {faq.map((q) => (
              <div key={q.question} className="mb-7">
                <h2>{q.question}</h2>
                <p>{q.answer}</p>
              </div>
            ))}
          </section>
        )}
        {slug === 'supported-sites' && (
          <>
            <Comparison
              rows={[
                ['Source', 'Link type', 'Availability'],
                ...platforms.map((row) => row.slice(0, 3)),
              ]}
            />
            <section>
              <h2>Which social media videos can I save?</h2>
              <p>
                Use only videos you have permission to save under the source
                terms. For a YouTube link, check the linked Commons record,
                credits and licence. The original file may be WebM, MP4 or OGV.
                MP3 conversion requires an accessible server source.
              </p>
            </section>
            <section>
              <h2>When a link has no download</h2>
              <p>
                Downly cannot process Facebook, TikTok, X or Vimeo links. For
                your own uploads see{' '}
                <a href="https://support.google.com/youtube/answer/56100">
                  YouTube Studio help
                </a>
                . Other services may offer creator-controlled options such as{' '}
                <a href="https://support.tiktok.com/en/using-tiktok/exploring-videos/video-downloads">
                  TikTok video downloads
                </a>
                .
              </p>
            </section>
          </>
        )}
        {slug === 'help' && (
          <>
            <section>
              <h2>No video preview</h2>
              <p>
                Remove any caption around the URL. Check that it opens a single
                public video. A missing Commons match means Downly found no
                qualifying copy. If the media server reports too many requests,
                pause and try later.
              </p>
            </section>
            <section>
              <h2>Download ready but file missing</h2>
              <p>
                Choose Download File and check browser Downloads, free space and
                pending save prompts. After 30 minutes the server link expires.
                Check for a local copy before starting a fresh job.
              </p>
            </section>
            <section>
              <h2>Blank PDF or missing words</h2>
              <p>
                Keep the original open. Check another page and try selecting a
                word. For a scan, use <ToolLink slug="ocr-pdf" label="OCR" />.
                On a low-memory phone, try a short range with{' '}
                <ToolLink slug="split-pdf" label="Split PDF" />. Save your work
                before reloading.
              </p>
            </section>
            <section>
              <h2>Report a repeatable problem</h2>
              <p>
                Note the browser, tool, file type and failing step. Leave out
                names, documents, links and passwords. The contact tracker is
                public.
              </p>
            </section>
          </>
        )}
        {groups.map(([name, links]) => (
          <section key={name}>
            <h2>{name}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {links
                .filter((t) => t.url !== url)
                .map((t) => (
                  <li key={t.url}>
                    <a href={t.url}>{t.name}</a>
                    {t.url.startsWith('/blog/') && (
                      <p className="text-sm">{posts[t.url.slice(6)].intro}</p>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
        {!items.length && (
          <section>
            <h2>Related pages</h2>
            <div className="flex flex-wrap gap-5">
              {related.map((s) => {
                const t = pages.find((p) => p.url === '/' + s)!;
                return (
                  <a key={s} href={t.url}>
                    {t.name}
                  </a>
                );
              })}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}

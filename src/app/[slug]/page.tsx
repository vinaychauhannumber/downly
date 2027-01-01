import { Resource } from '@/components/Resource';
import { hubs } from '@/lib/resources';
import { tools, bySlug } from '@/pdf/catalog';
import { ToolPage as PDFPage, toolMeta } from '@/pdf/ToolPage';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SEO_TOOLS } from '@/lib/seo-data';
import { INFO } from '@/lib/info';
import { pageMeta } from '@/lib/site-config';
import { ToolLandingView } from '@/components/ToolLandingView';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { StructuredData } from '@/components/StructuredData';

interface PageProps {
  params: Promise<{ slug: string }>;
}
export const dynamicParams = false;

export function generateStaticParams() {
  return [
    ...tools.filter((t) => t.slug !== 'pdf-editor').map((t) => t.slug),
    ...Object.keys(SEO_TOOLS),
    ...Object.keys(INFO), ...Object.keys(hubs),
  ].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const toolPage = bySlug(slug);
  if (Object.hasOwn(hubs,slug)) return pageMeta('/'+slug,hubs[slug][1],hubs[slug][2]);
  if (toolPage) return toolMeta(toolPage);
  if (Object.hasOwn(INFO, slug))
    return pageMeta('/' + slug, INFO[slug].title, INFO[slug].description);
  if (!Object.hasOwn(SEO_TOOLS, slug)) notFound();
  const tool = SEO_TOOLS[slug];
  return pageMeta('/' + slug, tool.title, tool.metaDescription);
}

export default async function ToolPage({ params }: PageProps) {
  const { slug } = await params;
  const toolPage = bySlug(slug);
  if (Object.hasOwn(hubs,slug)) return <Resource slug={slug}/>;
  if (toolPage) return <PDFPage tool={toolPage} />;
  if (Object.hasOwn(SEO_TOOLS, slug))
    return <ToolLandingView tool={SEO_TOOLS[slug]} />;
  if (!Object.hasOwn(INFO, slug)) notFound();
  const page = INFO[slug];
  const breadcrumbs = [{ name: page.label, url: '/' + slug }];
  return (
    <div className="min-h-screen bg-[#101112] font-[family-name:var(--font-geist-sans)] text-neutral-100">
      <StructuredData
        appName={page.title}
        appDescription={page.description}
        appUrl={'/' + slug}
        breadcrumbs={breadcrumbs}
      />
      <Header />
      <Breadcrumbs items={breadcrumbs} />
      <main className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{page.title}</h1>
        {page.sections.map(([heading, text]) => (
          <section key={heading} className="my-8">
            <h2 className="mb-2 text-xl font-semibold">{heading}</h2>
            <p className="leading-relaxed text-neutral-300">{text}</p>
          </section>
        ))}
        <div className="flex flex-wrap gap-5 text-emerald-300 underline">
          <Link href="/">Video downloader</Link>
          <Link href="/guides/why-video-downloads-fail">Troubleshooting</Link>
          {['contact', 'copyright'].includes(slug) && (
            <a href="https://github.com/vinaychauhannumber/downly/issues">
              GitHub Issues (public)
            </a>
          )}
          {slug === 'privacy' && (
            <a href="https://policies.google.com/technologies/partner-sites">
              Google privacy information
            </a>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

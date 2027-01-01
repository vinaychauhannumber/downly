import { pages } from '@/lib/resources';
import { absolute } from '@/lib/site-config';
export const dynamic = 'force-static';
export function GET() {
  const paths = [
    '/about',
    '/supported-sites',
    '/video-downloader',
    '/pdf-editor',
    '/pdf-tools',
    '/blog',
    '/help',
    '/faq',
    '/privacy',
    '/copyright',
    '/sitemap',
  ];
  return new Response(
    [
      '# Downly',
      '',
      '> Downly offers browser-based PDF tools and checks Instagram and YouTube links. YouTube public-domain matches come from Wikimedia Commons. Most uploads have no match. Server formats depend on source access. Only save authorised material.',
      '',
      '## Public pages',
      ...pages
        .filter((p) => paths.includes(p.url))
        .map((p) => '- [' + p.name + '](' + absolute(p.url) + ')'),
      '',
    ].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
}

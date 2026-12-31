import { tools } from '@/pdf/catalog';
import type { MetadataRoute } from 'next';
import { SEO_TOOLS } from '@/lib/seo-data';
import { GUIDES_DATA } from '@/lib/guides-data';
import { INFO } from '@/lib/info';
import { absolute } from '@/lib/site-config';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    '/guides',
    '/pdf-tools',
    ...tools.map((t) => '/' + t.slug),
    ...Object.keys(SEO_TOOLS).map((slug) => '/' + slug),
    ...Object.keys(INFO).map((slug) => '/' + slug),
    ...Object.keys(GUIDES_DATA).map((slug) => '/guides/' + slug),
  ];
  // Omit lastmod until the content store tracks individual revision timestamps.
  return paths.map((path) => ({ url: absolute(path) }));
}

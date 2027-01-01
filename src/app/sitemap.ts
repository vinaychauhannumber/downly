import type { MetadataRoute } from 'next';
import { pages } from '@/lib/resources';
import { answers } from '@/pdf/answers';
import { tools } from '@/pdf/catalog';
import { SEO_TOOLS } from '@/lib/seo-data';
import { absolute } from '@/lib/site-config';
export default function sitemap(): MetadataRoute.Sitemap {
  // Fail the release if two approved tools share their primary copy or FAQ.
  const entries = [
    ...tools.map((t) => [
      t.name,
      t.description,
      t.hint,
      ...(answers[t.slug] ?? []),
    ]),
    ...Object.values(SEO_TOOLS).map((t) => [
      t.title,
      t.metaDescription,
      t.intro.paragraphs[0],
      t.faqs[0]?.question,
      t.faqs[0]?.answer,
    ]),
  ];
  for (let i = 0; i < 5; i++) {
    const fields = entries.map((entry) => entry[i]?.trim().toLowerCase());
    if (
      fields.some((value) => !value) ||
      new Set(fields).size !== entries.length
    )
      throw new Error('Check missing or duplicate tool copy in column ' + i);
  }
  if (new Set(pages.map((p) => p.url)).size !== pages.length)
    throw new Error('Duplicate canonical path');
  return pages.map((p) => ({ url: absolute(p.url) }));
}

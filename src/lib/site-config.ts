import type { Metadata } from 'next';

// Public identity must not vary with the backend host or deployment URL.
export const SITE_URL = 'https://downly.co.uk';
export const absolute = (path: string) => new URL(path, SITE_URL).href;
export const shareImage = absolute('/downly.jpg');

// Only include translations with reviewed content and a matching route.
type Copy = { label: string; description: string };
export function localePages(
  path: string,
  english: Copy,
  translations: Record<string, Copy> = {},
) {
  return Object.entries({ en: english, ...translations }).map(
    ([lang, copy]) => ({
      ...copy,
      lang,
      url: absolute(
        lang === 'en' ? path : '/' + lang + (path === '/' ? '' : path),
      ),
    }),
  );
}
export function pageMeta(
  path: string,
  label: string,
  description: string,
  article = false,
  lang = 'en',
  translations: Record<string, Copy> = {},
): Metadata {
  const variants = localePages(path, { label, description }, translations);
  const current = variants.find((v) => v.lang === lang);
  if (!current) throw Error('Unreviewed language');
  const url = current.url;
  description = current.description;
  const title = current.label + ' | Downly';
  const images = [
    {
      url: shareImage,
      width: 1200,
      height: 630,
      alt: 'Downly video downloader',
    },
  ];
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(variants.map((v) => [v.lang, v.url])),
        'x-default': absolute(path),
      },
    },
    robots: { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: {
      title,
      description,
      url,
      siteName: 'Downly',
      type: article ? 'article' : 'website',
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

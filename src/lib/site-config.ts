import type { Metadata } from 'next';

// Public identity must not vary with the backend host or deployment URL.
export const SITE_URL = 'https://downly.co.uk';
export const absolute = (path: string) => new URL(path, SITE_URL).href;
export const shareImage = absolute('/downly.jpg');

export function pageMeta(path: string, label: string, description: string, article = false): Metadata {
  const url = absolute(path);
  const title = label + ' | Downly';
  const images = [{ url: shareImage, width: 1200, height: 630, alt: 'Downly video downloader' }];
  return {
    title, description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: { title, description, url, siteName: 'Downly', type: article ? 'article' : 'website', images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

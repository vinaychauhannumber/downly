import type { MetadataRoute } from 'next';
import { absolute } from '@/lib/site-config';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: '/api/' },
      {
        userAgent: ['GPTBot', 'ClaudeBot', 'Applebot-Extended'],
        disallow: '/',
      },
    ],
    sitemap: absolute('/sitemap.xml'),
  };
}

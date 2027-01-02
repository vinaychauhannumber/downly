import { tools } from './src/pdf/catalog';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'img.youtube.com' },
      { protocol: 'https', hostname: 'i.ytimg.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'instagram.com' },
      { protocol: 'https', hostname: '*.cdninstagram.com' },
      { protocol: 'https', hostname: '*.fbcdn.net' },
    ],
  },
  async rewrites() {
    const backendUrl =
      process.env.BACKEND_API_URL ||
      (process.env.VERCEL ? 'https://downlyfree.onrender.com' : undefined);

    if (backendUrl) {
      const cleanUrl = backendUrl.replace(/\/$/, '');
      return {
        beforeFiles: [
          { source: '/api/pair', destination: cleanUrl + '/api/pair' },
          {
            source: '/api/health',
            destination: `${cleanUrl}/api/health`,
          },
          {
            source: '/api/analyze',
            destination: `${cleanUrl}/api/analyze`,
          },
          {
            source: '/api/download',
            destination: `${cleanUrl}/api/download`,
          },
          {
            source: '/api/download/:path*',
            destination: `${cleanUrl}/api/download/:path*`,
          },
        ],
        afterFiles: [],
        fallback: [],
      };
    }
    return [];
  },
  async redirects() {
    return [
      {
        source: '/privacy-policy',
        destination: '/privacy',
        permanent: true,
      },
      { source: '/terms-of-service', destination: '/terms', permanent: true },
      { source: '/dmca', destination: '/copyright', permanent: true },
      {
        source: '/social-media-video-downloader',
        destination: '/video-downloader',
        permanent: true,
      },
      {
        source: '/instagram-reels-downloader',
        destination: '/instagram-reel-downloader',
        permanent: true,
      },
    ];
  },
  async headers() {
    const release = process.env.VERCEL_GIT_COMMIT_SHA;
    const noIndex = [
      { key: 'X-Robots-Tag', value: 'noindex, nofollow, nosnippet' },
    ];
    return [
      ...(release && /^[a-f0-9]{40}$/.test(release)
        ? ['/', '/pdf-tools'].map(source => ({
            source,
            headers: [{key: 'X-Downly-Release', value: release}],
          }))
        : []),
      {
        source: '/pdfjs/ml/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://huggingface.co https://*.hf.co https://*.huggingface.co",
          },
        ],
      },
      {
        // The isolated PDF/A route also starts the PDF.js module worker.
        source: '/pdfjs/build/pdf.worker.min.mjs',
        headers: [
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
        ],
      },
      {
        source: '/pdfjs/validation/:path*',
        headers: [
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
        ],
      },
      {
        source: '/pdfjs/office/:path*',
        headers: [
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'none'; script-src 'self' 'unsafe-eval'; worker-src 'self'; connect-src blob:;",
          },
        ],
      },
      ...tools.map(({ slug }) => ({
        source: '/' + slug,
        headers: [
          {
            key: 'Content-Security-Policy',
            value:
              "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" +
              (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '') +
              "; worker-src 'self' blob:; connect-src 'self' blob:" +
              (slug === 'html-to-pdf' ? ' https://en.wikipedia.org' : '') +
              (process.env.NODE_ENV === 'development' ? ' ws:' : '') +
              "; object-src 'none'; frame-src 'none'; img-src 'self' data: blob:",
          },
          ...([
            'word-to-pdf',
            'excel-to-pdf',
            'powerpoint-to-pdf',
            'pdf-to-pdfa',
          ].includes(slug)
            ? [
                { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
                { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
              ]
            : []),
        ],
      })),
      { source: '/api/:path*', headers: noIndex },
      { source: '/downly-companion.zip', headers: noIndex },
      { source: '/indexnow.txt', headers: noIndex },
      ...[
        'url',
        'video',
        'jobId',
        'file',
        'token',
        'result',
        'download',
        'pair',
        'search',
        'q',
      ].map((key) => ({
        source: '/:path*',
        has: [{ type: 'query' as const, key }],
        headers: noIndex,
      })),
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

export default nextConfig;

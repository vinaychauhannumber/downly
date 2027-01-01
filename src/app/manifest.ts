import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Downly',
    short_name: 'Downly',
    start_url: '/',
    display: 'browser',
    background_color: '#101112',
    theme_color: '#101112',
    icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}

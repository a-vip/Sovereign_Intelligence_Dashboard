export default function manifest() {
  return {
    name: 'Sovereign — Global AI Safety & Policy Observatory',
    short_name: 'Sovereign',
    description:
      'Live geospatial observatory tracking binding AI legislation, landmark AI case law, frontier safety governance, autonomous weapons (LAWS), and compute sovereignty.',
    start_url: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f8fafc',
    theme_color: '#0284c7',
    categories: ['news', 'education', 'government', 'productivity'],
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable'
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml'
      }
    ]
  };
}

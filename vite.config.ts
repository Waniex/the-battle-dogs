import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative Pfade: läuft auf GitHub Pages im Unterordner genauso wie lokal.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    // Installierbare Web-App: Manifest, Service Worker mit Offline-Cache und automatische Updates.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['icon-192.svg', 'icon-512.svg'],
      manifest: {
        name: 'The Battle Dogs',
        short_name: 'Battle Dogs',
        description: 'Verteidige die Hundehütte und zerlege den Riesen-Staubsauger.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#0f172a',
        theme_color: '#f59e0b',
        icons: [
          { src: 'icon-192.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}'],
        // Das Spiel-Bundle ist gut 1 MB groß; mit Puffer für künftige Inhalte.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Supabase (Cloud-Save, Bestenlisten, Live-Ticker) liegt auf einer anderen Domain und wird nie zwischengespeichert.
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './', // läuft auch in einem Unterordner, z. B. auf GitHub Pages
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-180.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
      manifest: {
        id: './',
        name: 'Urlaubsplaner',
        short_name: 'Urlaub',
        description: 'Urlaub planen mit den Feiertagen deines Bundeslands.',
        lang: 'de',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#e6edf0',
        theme_color: '#e6edf0',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});

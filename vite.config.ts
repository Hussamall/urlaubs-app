import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Erlaubt nur eigene Dateien. Nur im Build, weil der Dev-Server Inline-Skripte braucht. */
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content:
          "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; " +
          "manifest-src 'self'; worker-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'",
      },
      injectTo: 'head-prepend',
    },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
};

export default defineConfig({
  base: './', // läuft auch in einem Unterordner, z. B. auf GitHub Pages
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
  plugins: [
    react(),
    csp,
    VitePWA({
      // Neue Version erst aktivieren, wenn main.tsx es sagt, sonst fehlen einer ladenden Seite Dateien.
      registerType: 'prompt',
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

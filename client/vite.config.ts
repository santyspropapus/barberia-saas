import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

export default defineConfig({
  // Rutas relativas: funciona en la raíz del dominio o en una subcarpeta.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  // ExcelJS y jsPDF son pesados pero se cargan solo al exportar.
  build: { chunkSizeWarningLimit: 1000 },
  // En desarrollo, /api va al servidor Express local.
  server: { proxy: { '/api': 'http://localhost:3000' } },
  preview: { proxy: { '/api': 'http://localhost:3000' } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Barbería · Cobros y Cortes',
        short_name: 'Barbería',
        description: 'Cobros, gastos y cortes de caja para tu barbería. Funciona sin internet.',
        lang: 'es-MX',
        id: './',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#18181b',
        theme_color: '#18181b',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        // Nunca servir ni cachear la API desde el Service Worker.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
});

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiUrl = env.VITE_API_URL ?? (mode === 'production' ? '/api' : 'http://localhost:3051/api');

  return {
    define: {
      __API_URL__: JSON.stringify(apiUrl),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // Mantido em /sw.js (o mesmo path das primeiras versões) de propósito:
        // o browser só atualiza um Service Worker quando o path é o mesmo.
        // Com o path trocado, quem ainda tinha o SW antigo ficava preso numa
        // versão congelada do site (index.html antigo servido do cache).
        filename: 'sw.js',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'Kairos Serviços - Marketplace & Comércio Local',
          short_name: 'KairosServ',
          description: 'Kairos Serviços — Marketplace local de serviços e comércio de Sorocaba/SP e região',
          lang: 'pt-BR',
          theme_color: '#0d9488',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      host: '0.0.0.0',
      // Aceita qualquer Host (servido atrás do Caddy com Host header do domínio real)
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      // Aceita qualquer Host (atrás do Caddy)
      allowedHosts: true,
    },
  };
});

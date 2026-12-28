import fs from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};
const basePath = process.env.VITE_BASE_PATH || './';
const isDesktopBuild = process.env.VITE_TARGET === 'desktop';

export default defineConfig({
  base: basePath,
  clearScreen: false,
  server: {
    strictPort: true,
    port: 5173,
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(!isDesktopBuild
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icons/*.png', 'icons/*.svg'],
            manifest: {
              name: 'Korbly — Einkaufsliste',
              short_name: 'Korbly',
              description:
                'Schnelle, visuelle Einkaufsliste mit Laufweg-Sortierung, Spracheingabe & Gemini-Import',
              lang: 'de',
              display: 'standalone',
              orientation: 'portrait',
              start_url: './',
              scope: './',
              theme_color: '#ffffff',
              background_color: '#f8fafc',
              icons: [
                {
                  src: 'icons/icon-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
                {
                  src: 'icons/icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                },
                {
                  src: 'icons/icon-maskable-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
              share_target: {
                action: './',
                method: 'GET',
                params: {
                  title: 'share_title',
                  text: 'share_text',
                  url: 'share_url',
                },
              },
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,webmanifest}'],
              cleanupOutdatedCaches: true,
            },
          }),
        ]
      : [
          {
            name: 'korbly-desktop-pwa-stub',
            resolveId(id: string) {
              if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
              return null;
            },
            load(id: string) {
              if (id === '\0virtual:pwa-register') {
                return 'export function registerSW() { return () => {}; }';
              }
              return null;
            },
          },
        ]),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    include: ['src/__tests__/**/*.test.ts?(x)'],
  },
});

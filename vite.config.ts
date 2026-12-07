import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// base relative : fonctionne sur GitHub Pages (sous-dossier) et dans l'APK Capacitor.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        app: path.resolve(import.meta.dirname, 'app/index.html'),
      },
    },
  },
  plugins: [
    react(),
    {
      // vite-plugin-pwa ajoute un lien ./manifest.webmanifest à chaque page : faux depuis app/, qui a déjà le bon lien.
      name: 'fix-app-manifest-link',
      enforce: 'post',
      generateBundle(_, bundle) {
        const page = bundle['app/index.html'];
        if (page && page.type === 'asset' && typeof page.source === 'string')
          page.source = page.source.replace(/\s*<link rel="manifest" href="\.\/manifest\.webmanifest">/, '');
      },
    },
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        id: './app/',
        name: 'AIT AlgoLab',
        short_name: 'AlgoLab',
        description: 'Apprendre, comprendre et programmer. Simulateur d’algorithmique en français par Azonips Institute of Technology.',
        lang: 'fr',
        start_url: './app/',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#EEF3FA',
        theme_color: '#013B83',
        categories: ['education'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
        globIgnores: ['**/*.apk'],
        navigateFallback: null,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});

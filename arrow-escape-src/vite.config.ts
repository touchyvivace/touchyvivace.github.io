import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// GitHub Pages serves the built game from ../arrow-escape, which is committed.
export default defineConfig({
  base: '/arrow-escape/',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { outDir: '../arrow-escape', emptyOutDir: true, target: ['es2021', 'safari15.4'], modulePreload: { polyfill: false } },
  preview: { port: 4173, strictPort: true },
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'], testTimeout: 120_000 },
  plugins: [VitePWA({
    registerType: 'prompt',
    injectRegister: null, // src/pwa.ts registers it, so that an update never reloads a puzzle
    manifest: {
      id: '/arrow-escape/', name: 'Arrow Escape', short_name: 'Arrow Escape', lang: 'en', dir: 'ltr',
      description: '1,500 arrow puzzles on colourful road signs. Send every arrow off the board in the right order. Works offline.',
      start_url: '/arrow-escape/', scope: '/arrow-escape/', display: 'standalone', orientation: 'any',
      background_color: '#62c6ea', theme_color: '#62c6ea', categories: ['games', 'puzzle', 'entertainment'],
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      screenshots: [
        { src: 'screenshots/home.png', sizes: '780x1520', type: 'image/png', form_factor: 'narrow', label: 'The menu' },
        { src: 'screenshots/puzzle.png', sizes: '780x1520', type: 'image/png', form_factor: 'narrow', label: 'A puzzle with turn plates' },
        { src: 'screenshots/wide.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'On a computer, at night' },
      ],
      shortcuts: [
        { name: 'Continue', url: '/arrow-escape/?go=continue', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        { name: 'Daily puzzle', url: '/arrow-escape/?go=daily', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        { name: 'Free play', url: '/arrow-escape/?go=free', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
      ],
    },
    workbox: {
      cacheId: 'arrow-escape', globPatterns: ['**/*.{js,css,html,woff2,png,svg}'], globIgnores: ['screenshots/**'],
      cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: false,
      navigateFallback: '/arrow-escape/index.html', ignoreURLParametersMatching: [/^go$/, /^utm_/],
    },
  })],
});

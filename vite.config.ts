import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Cloudflare Pages serves the app from the site root. Set BASE_PATH only if it's ever hosted
// under a sub-path (e.g. BASE_PATH=/botc/).
const base = process.env.BASE_PATH ?? '/';

const buildId = (process.env.CF_PAGES_COMMIT_SHA ?? process.env.GITHUB_SHA)?.slice(0, 7) ?? 'dev';

export default defineConfig({
  base,
  // The visual mock-up has its own entry and never starts the real app or opens a host.
  build: { rolldownOptions: { input: { index: 'index.html', preview: 'preview/index.html' } } },
  server: {
    port: Number(process.env.PORT) || 5173,
    // The API runs separately in development: npm run dev:api.
    proxy: { '/api': 'http://localhost:8788' },
  },
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
    // Cloudflare Pages and GitHub Actions each expose the commit being built.
    __BUILD_ID__: JSON.stringify(buildId),
  },
  plugins: [
    react(),
    {
      name: 'published-version',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'app-version.json',
          source: JSON.stringify({ build: buildId }),
        });
      },
    },
    VitePWA({
      // The app registers once, checks while open and reloads only the tab that asked.
      injectRegister: false,
      // 'prompt', not 'autoUpdate': a new version must never reload the page mid-game.
      // The app shows an "update available" banner and only applies it when asked.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'favicon.svg', 'ruby-apple-180.png', 'ccc-logo.png'],
      manifest: {
        name: 'The Grim Hour',
        short_name: 'The Grim Hour',
        description: 'Grimoire and guided night order for Blood on the Clocktower Storytellers.',
        theme_color: '#14110f',
        background_color: '#14110f',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'ruby-transparent-64.png', sizes: '64x64', type: 'image/png' },
          { src: 'ruby-transparent-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'ruby-transparent-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'ruby-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache everything, including character icons, so a game never needs signal.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,json,woff2}'],
        globIgnores: ['app-version.json'],
        navigateFallbackDenylist: [/^\/api\//, /^\/preview(?:\/|$)/],
        // Cache a spare preview under a distinct key. A normal visit can then load
        // new designs even when another tab has kept the previous worker active.
        modifyURLPrefix: { 'preview/index.html': 'preview/?offline=1' },
        runtimeCaching: [
          {
            urlPattern: ({ url, request, sameOrigin }) =>
              sameOrigin &&
              request.mode === 'navigate' &&
              /\/preview\/(?:index\.html)?$/.test(url.pathname),
            handler: 'NetworkOnly',
            options: { precacheFallback: { fallbackURL: base + 'preview/?offline=1' } },
          },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'server/**/*.test.ts'],
    environment: 'node',
  },
});

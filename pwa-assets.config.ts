import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the app icons (favicon, Android, maskable, Apple) from public/logo.svg.
// Run `npm run generate-pwa-assets` after changing the logo; the output is committed.
export default defineConfig({
  preset: minimal2023Preset,
  images: ['public/logo.svg'],
});

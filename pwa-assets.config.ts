import { defineConfig } from '@vite-pwa/assets-generator/config';

// Generates the app icons (favicon, Android, maskable, Apple) from public/ruby.svg.
// Run `npm run generate-pwa-assets` after changing the logo; the output is committed.
export default defineConfig({
  preset: {
    // New URLs let previously installed apps pick up the new artwork.
    assetName: (type, size) => `ruby-${type}-${size.width}.png`,
    png: { palette: false },
    transparent: { sizes: [64, 192, 512], padding: 0, favicons: [[48, 'favicon.ico']] },
    // Keep all eight corners inside the central 80% diameter on masked launchers.
    maskable: { sizes: [512], padding: 0.26, resizeOptions: { background: '#1b101c' } },
    apple: { sizes: [180], padding: 0.14, resizeOptions: { background: '#1b101c' } },
  },
  images: ['public/ruby.svg'],
});

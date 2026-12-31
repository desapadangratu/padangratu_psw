import cloudflare from '@astrojs/cloudflare';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'server',
  adapter: cloudflare({ imageService: 'passthrough' }),
  session: false,
  trailingSlash: 'always',
  compressHTML: true,
  // Halaman tujuan diunduh lebih dulu saat tautannya terlihat atau disorot.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  // Skrip selalu jadi berkas terpisah supaya aturan keamanan (CSP) tetap ketat.
  vite: { build: { assetsInlineLimit: 0 } },
});

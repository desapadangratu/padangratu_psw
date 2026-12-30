import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://padangratu-psw.desa.id',
  output: 'static',
  trailingSlash: 'always',
  compressHTML: true,
  // Halaman tujuan diunduh lebih dulu saat tautannya terlihat atau disorot.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  // Skrip selalu jadi berkas terpisah supaya aturan keamanan (CSP) tetap ketat.
  vite: { build: { assetsInlineLimit: 0 } },
});

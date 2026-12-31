import type { APIRoute } from 'astro';
import { ambilAlamat } from '../lib/basisdata';
import { pengaturan } from '../lib/pengaturan';
// Disusun dari database setiap diminta, jadi berita dan produk baru langsung masuk.
export const GET: APIRoute = async () => {
  try {
    const isi = (await ambilAlamat()).map((b) => `<url><loc>${pengaturan.alamat}/${b.jenis}/${b.slug}/</loc><lastmod>${(b.diubah ?? '').slice(0, 10)}</lastmod></url>`);
    const tetap = ['', 'profil/', 'profil/pemerintah/', 'umkm/', 'berita/', 'galeri/', 'kontak/'].map((j) => `<url><loc>${pengaturan.alamat}/${j}</loc></url>`);
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...tetap, ...isi].join('')}</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
  } catch {
    return new Response(null, { status: 503, headers: { 'Retry-After': '300' } });
  }
};

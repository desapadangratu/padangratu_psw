import type { APIRoute } from 'astro';
import { berita, umkm } from '../lib/konten';
export const GET: APIRoute = ({ site }) => {
  const jalur = ['', 'profil/', 'umkm/', 'berita/', 'kontak/', ...berita.filter((b) => !b.contoh).map((b) => `berita/${b.slug}/`), ...umkm.filter((u) => !u.contoh).map((u) => `umkm/${u.slug}/`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${jalur.map((j) => `<url><loc>${new URL(j, site)}</loc></url>`).join('')}</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};

import type { APIRoute } from 'astro';
import { pengaturan } from '../lib/pengaturan';
export const GET: APIRoute = () =>
  new Response(pengaturan.resmi ? `User-agent: *\nAllow: /\nSitemap: ${pengaturan.alamat}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');

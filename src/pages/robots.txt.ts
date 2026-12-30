import type { APIRoute } from 'astro';
import { resmi } from '../lib/konten';
export const GET: APIRoute = ({ site }) =>
  new Response(resmi ? `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap.xml', site)}\n` : 'User-agent: *\nDisallow: /\n');

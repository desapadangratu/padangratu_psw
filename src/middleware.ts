import { defineMiddleware } from 'astro:middleware';
import { pengaturan } from './lib/pengaturan';

const UMUM = "default-src 'none'; script-src 'self' 'inline-speculation-rules'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const TURNSTILE = 'https://challenges.cloudflare.com';
// Hanya halaman admin yang boleh menghubungi Supabase dan Turnstile
const admin = () => {
  const s = pengaturan.url;
  return `default-src 'none'; script-src 'self' ${TURNSTILE}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: ${s}; font-src 'self'; connect-src 'self' ${s}; frame-src ${TURNSTILE}; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
};

export const onRequest = defineMiddleware(async (ctx, lanjut) => {
  const r = await lanjut();
  const jalur = ctx.url.pathname;
  const kelola = jalur.startsWith('/kelola-desa');
  const h = r.headers;
  h.set('Content-Security-Policy', kelola ? admin() : UMUM);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', kelola ? 'no-referrer' : 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  h.set('Strict-Transport-Security', 'max-age=31536000');
  if (kelola) {
    h.set('Cache-Control', 'no-store');
    h.set('X-Robots-Tag', 'noindex, nofollow');
    h.set('Cross-Origin-Opener-Policy', 'same-origin');
  } else if (!h.has('Cache-Control')) {
    h.set('Cache-Control', r.status === 200 ? 'public, max-age=15' : 'no-store');
  }
  return r;
});

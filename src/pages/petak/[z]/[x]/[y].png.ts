import type { APIRoute } from 'astro';
import { pengaturan } from '../../../../lib/pengaturan';
import { petakBoleh } from '../../../../lib/petak';

const tolak = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

// Gambar peta OpenStreetMap diteruskan lewat situs ini, jadi CSP tidak perlu dibuka untuk alamat lain.
// Aturan OSM: sebutkan identitas situs, simpan minimal 7 hari, dan tampilkan sumbernya di peta.
export const GET: APIRoute = async ({ params }) => {
  const [z, x, y] = [params.z, params.x, params.y].map((v) => (/^\d{1,7}$/.test(v ?? '') ? Number(v) : NaN));
  if (!petakBoleh(z, x, y)) return tolak(404);
  try {
    const r = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, {
      headers: { 'User-Agent': `SitusDesaPadangRatu/2.0 (+${pengaturan.alamat}/kontak/)`, Referer: `${pengaturan.alamat}/` },
      cf: { cacheEverything: true, cacheTtlByStatus: { '200': 604800, '400-599': 0 } },
      signal: AbortSignal.timeout(10_000),
    } as RequestInit);
    if (!r.ok) return tolak(503);
    return new Response(r.body, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' } });
  } catch {
    return tolak(503);
  }
};

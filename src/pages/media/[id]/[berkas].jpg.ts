import type { APIRoute } from 'astro';
import { kepala, pengaturan, siap } from '../../../lib/pengaturan';

export const prerender = false;
const tolak = (status = 404) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

// Foto diambil dengan hak pengunjung, jadi Supabase hanya memberi foto dari isi yang sedang tayang.
export const GET: APIRoute = async ({ params }) => {
  const { id = '', berkas = '' } = params;
  if (!siap || !/^[0-9a-f-]{36}$/.test(id) || !/^(1600|800|og)$/.test(berkas)) return tolak();
  try {
    const r = await fetch(`${pengaturan.url}/storage/v1/object/authenticated/foto/${id}/${berkas}.jpg`, { headers: kepala(), signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return tolak(r.status >= 500 ? 503 : 404);
    return new Response(r.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' } });
  } catch {
    return tolak(503);
  }
};

import type { APIRoute } from 'astro';
// Dibaca Halaman Posting untuk tahu apakah terbitan terakhir sudah tayang.
export const GET: APIRoute = () => new Response(JSON.stringify({ dibangun: Date.now() }));

import { kepala, pengaturan, siap } from './pengaturan';
import contoh from '../data/isi-awal.json';

export interface Baris { id: string; jenis: string; slug: string; urutan: number; tanggal: string | null; data: Record<string, any>; ringkas?: string; diubah?: string }
interface Hasil { baris: Baris[]; jumlah: number }

// Simpanan singkat di memori. Ditambah 15 detik di browser, perubahan terlihat paling lama 30 detik.
const UMUR_MS = 15_000;
const simpanan = new Map<string, { waktu: number; isi: Hasil }>();

/** Di komputer sendiri (npm run dev) tanpa Supabase: pakai isi awal supaya tampilannya tetap bisa dilihat. */
const modeContoh = import.meta.env.DEV && !siap;

async function minta(kueri: string): Promise<Hasil> {
  if (!siap) throw new Error('Supabase belum diatur');
  const r = await fetch(`${pengaturan.url}/rest/v1/tayang?${kueri}`, { headers: { ...kepala(), Prefer: 'count=exact' }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`Supabase ${r.status}`);
  const baris = (await r.json()) as Baris[];
  return { baris, jumlah: Number(r.headers.get('content-range')?.split('/')[1]) || baris.length };
}

export async function tanya(kueri: string): Promise<Hasil> {
  const ada = simpanan.get(kueri);
  if (ada && Date.now() - ada.waktu < UMUR_MS) return ada.isi;
  const waktu = Date.now();
  // Yang disimpan hasil jadinya, bukan Promise-nya: di Cloudflare, Promise milik satu permintaan
  // tidak boleh ditunggu permintaan lain. Kegagalan tidak pernah disimpan.
  const isi = await minta(kueri);
  if (simpanan.size > 200) simpanan.clear();
  simpanan.set(kueri, { waktu, isi });
  return isi;
}

const KOLOM = 'id,jenis,slug,urutan,tanggal,data';
const KARTU = 'id,jenis,slug,urutan,tanggal,ringkas,judul:data->>judul,kategori:data->>kategori,foto:data->foto';
const kartu = (h: Hasil): Hasil => ({ ...h, baris: h.baris.map((b: any) => ({ ...b, data: { judul: b.judul, kategori: b.kategori, foto: b.foto } })) });
const KOSONG: Hasil = { baris: [], jumlah: 0 };

export const ambilInti = async () => (modeContoh ? (contoh as unknown as Baris[]) : (await tanya(`select=${KOLOM}&jenis=not.in.(berita,galeri,agenda)&order=urutan,id`)).baris);
export const ambilBerita = async (batas: number, mulai = 0, saringan = '') =>
  modeContoh ? KOSONG : kartu(await tanya(`select=${KARTU}&jenis=eq.berita${saringan}&order=tanggal.desc,id&limit=${batas}&offset=${mulai}`));
export const ambilSatuBerita = async (slug: string) => (modeContoh ? undefined : (await tanya(`select=${KOLOM}&jenis=eq.berita&slug=eq.${slug}`)).baris[0]);
/** Kegiatan mulai hari ini (WIB) ke depan. Yang sudah lewat otomatis tidak tampil. */
export const ambilAgenda = async () => (modeContoh ? KOSONG : await tanya(`select=${KOLOM}&jenis=eq.agenda&tanggal=gte.${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())}&order=tanggal,id&limit=20`)).baris;
export const ambilGaleri = async (batas: number, mulai = 0) => (modeContoh ? KOSONG : kartu(await tanya(`select=${KARTU}&jenis=eq.galeri&order=tanggal.desc,id&limit=${batas}&offset=${mulai}`)));
export const ambilSatuAlbum = async (slug: string) => (modeContoh ? undefined : (await tanya(`select=${KOLOM}&jenis=eq.galeri&slug=eq.${slug}`)).baris[0]);
export const ambilAlamat = async () => (modeContoh ? KOSONG : await tanya('select=jenis,slug,diubah&jenis=in.(berita,galeri,umkm)&order=diubah.desc&limit=1000')).baris;

/** Dipanggil terjadwal supaya proyek Supabase gratis tidak dijeda karena sepi. */
export async function sentuhDatabase() {
  const r = await fetch(`${pengaturan.url}/rest/v1/tayang?select=id&limit=1`, { headers: kepala(), signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`Database tidak menjawab: ${r.status}`);
  console.log('Database menjawab.');
}

import type { ImageMetadata } from 'astro';
import dasar from '../data/desa.json';
import konten from '../data/konten.json';
import contoh from '../data/contoh.json';

export interface Berita { slug: string; judul: string; tanggal: string; isi: string; foto: string[]; slide: boolean; contoh?: boolean }
export interface Umkm { slug: string; nama: string; pemilik: string; kategori: string; deskripsi: string; harga: string; wa: string; foto: string[]; contoh?: boolean }

export const mode_dev = import.meta.env.DEV;
export const resmi = import.meta.env.PUBLIC_SITUS_RESMI === 'ya';
// Contoh hanya ada di mode dev atau demo, dan tidak pernah ikut situs resmi.
const pakaiContoh = !resmi && (mode_dev || import.meta.env.PUBLIC_CONTOH === 'ya');

const isi = konten as unknown as { berita: Berita[]; umkm: Umkm[]; info: Record<string, string> };

export const berita: Berita[] = [...isi.berita, ...(pakaiContoh && !isi.berita.length ? (contoh.berita as Berita[]) : [])]
  .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
export const umkm: Umkm[] = [...isi.umkm, ...(pakaiContoh && !isi.umkm.length ? (contoh.umkm as Umkm[]) : [])];

const info = Object.fromEntries(Object.entries(isi.info).filter(([k, v]) => k in dasar.kontak && v));
export const desa = { ...dasar, kontak: { ...dasar.kontak, ...info } };

export const BERITA_PER_HALAMAN = 9;
export const jumlahHalaman = Math.max(1, Math.ceil(berita.length / BERITA_PER_HALAMAN));

const berkas = import.meta.glob<{ default: ImageMetadata }>('/src/assets/{foto,unggahan}/*.{jpg,jpeg,png,webp}', { eager: true });
const petaFoto = new Map(Object.entries(berkas).map(([k, v]) => [k.split('/').pop()!, v.default]));
export const foto = (nama?: string) => (nama ? petaFoto.get(nama) : undefined);

export const tanggalPanjang = (t: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(t + 'T00:00:00Z'));
export const angka = (n: number) => new Intl.NumberFormat('id-ID').format(n);
export const paragraf = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
export const ringkas = (t: string, n = 130) => {
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…';
};
export const nomorWa = (n: string) => {
  const d = n.replace(/\D/g, '').replace(/^0/, '62');
  return /^62\d{8,13}$/.test(d) ? d : '';
};
export const tautanWa = (n: string, pesan: string) => `https://wa.me/${nomorWa(n)}?text=${encodeURIComponent(pesan)}`;
export const tautanPeta = /^https:\/\/(maps\.app\.goo\.gl|www\.google\.com\/maps|maps\.google\.com)\//.test(desa.kontak.maps)
  ? desa.kontak.maps
  : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Kantor Desa Padang Ratu, Gedong Tataan, Pesawaran');

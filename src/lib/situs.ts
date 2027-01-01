import { ambilInti, type Baris } from './basisdata';

export interface Umkm { slug: string; nama: string; pemilik: string; kategori: string; deskripsi: string; harga: string; wa: string; foto: string[] }
export interface Berita { slug: string; judul: string; tanggal: string; isi: string; ringkas: string; foto: string[] }
export interface Album { slug: string; judul: string; tanggal: string; isi: string; kategori: string; foto: string[] }
export interface Slide { judul: string; teks: string; foto: string; ke: string; ajak: string }
export interface Potensi { judul: string; teks: string; foto: string }
type Pasang = [string, string][];
type Orang = [string, string, string]; // nama, jabatan, foto
export interface Agenda { judul: string; tanggal: string; waktu: string; tempat: string; isi: string; foto?: string }
export interface Inti {
  slide: Slide[]; potensi: Potensi[]; umkm: Umkm[];
  profil: { pembuka_judul: string; pembuka_teks: string; letak: string; sejarah: string; batas: Pasang; jarak: Pasang; fasilitas: Pasang; penduduk: { total: number; laki: number; perempuan: number; kk: number; per: string }; dusun: { nama: string; jiwa: number; kk: number }[] };
  pemerintah: { perangkat: Orang[]; kadus: Pasang; bpd: Orang[]; kades: Pasang };
  kontak: { alamat: string; jam: string; telepon: string; whatsapp: string; email: string; maps: string };
}

const t = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const n = (v: unknown) => Math.max(0, Math.round(Number(v)) || 0);
const pasang = (v: unknown): Pasang => (Array.isArray(v) ? v : []).map((r) => [t(r?.[0]), t(r?.[1])] as [string, string]).filter(([a, b]) => a || b);
const orang = (v: unknown): Orang[] => (Array.isArray(v) ? v : []).map((r) => [t(r?.[0]), t(r?.[1]), t(r?.[2])] as Orang).filter(([a, b]) => a || b);
const foto = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

export const jadiBerita = (b: Baris): Berita => ({ slug: b.slug, judul: t(b.data.judul), tanggal: b.tanggal ?? '', isi: t(b.data.isi), ringkas: b.ringkas ?? t(b.data.isi), foto: foto(b.data.foto) });
export const jadiAlbum = (b: Baris): Album => ({ kategori: t(b.data.kategori), slug: b.slug, judul: t(b.data.judul), tanggal: b.tanggal ?? '', isi: t(b.data.isi), foto: foto(b.data.foto) });
export const jadiAgenda = (b: Baris): Agenda => ({ judul: t(b.data.judul), tanggal: b.tanggal ?? '', waktu: t(b.data.waktu), tempat: t(b.data.tempat), isi: t(b.data.isi), foto: Array.isArray(b.data.foto) ? b.data.foto[0] : undefined });
export const jadiUmkm = (b: Baris): Umkm => ({ slug: b.slug, nama: t(b.data.nama), pemilik: t(b.data.pemilik), kategori: t(b.data.kategori) || 'Lainnya', deskripsi: t(b.data.deskripsi), harga: t(b.data.harga), wa: t(b.data.wa), foto: foto(b.data.foto) });

/** Menyusun baris database menjadi isi situs. Bagian yang kosong tetap punya bentuk yang aman ditampilkan. */
export function susun(baris: Baris[]): Inti {
  const jenis = (j: string) => baris.filter((b) => b.jenis === j);
  const satu = (j: string) => jenis(j)[0]?.data ?? {};
  const p = satu('profil'), g = satu('pemerintah'), k = satu('kontak');
  return {
    slide: jenis('slide').map(({ data: d }) => ({ judul: t(d.judul), teks: t(d.teks), foto: foto(d.foto)[0] ?? '', ke: t(d.tautan) || '/', ajak: t(d.ajakan) || 'Lihat' })),
    potensi: jenis('potensi').map(({ data: d }) => ({ judul: t(d.judul), teks: t(d.teks), foto: foto(d.foto)[0] ?? '' })),
    umkm: jenis('umkm').map(jadiUmkm),
    profil: {
      pembuka_judul: t(p.pembuka_judul), pembuka_teks: t(p.pembuka_teks), letak: t(p.letak), sejarah: t(p.sejarah),
      batas: pasang(p.batas), jarak: pasang(p.jarak), fasilitas: pasang(p.fasilitas),
      penduduk: { total: n(p.penduduk?.total), laki: n(p.penduduk?.laki), perempuan: n(p.penduduk?.perempuan), kk: n(p.penduduk?.kk), per: t(p.penduduk?.per) },
      dusun: (Array.isArray(p.dusun) ? p.dusun : []).map((d: any) => ({ nama: t(d?.nama), jiwa: n(d?.jiwa), kk: n(d?.kk) })).filter((d: any) => d.nama),
    },
    pemerintah: { perangkat: orang(g.perangkat), kadus: pasang(g.kadus), bpd: orang(g.bpd), kades: pasang(g.kades) },
    kontak: { alamat: t(k.alamat), jam: t(k.jam), telepon: t(k.telepon), whatsapp: t(k.whatsapp), email: t(k.email), maps: t(k.maps) },
  };
}
export const KOSONG = susun([]);

/** Memuat isi halaman. Hasil null = database tidak bisa dihubungi, halaman memakai tampilan cadangan. */
export async function muat<T>(locals: App.Locals, tambahan?: () => Promise<T>): Promise<{ inti: Inti; lain: T } | null> {
  try {
    const [baris, lain] = await Promise.all([ambilInti(), tambahan?.() as Promise<T>]);
    locals.inti = susun(baris);
    return { inti: locals.inti, lain };
  } catch (e) {
    console.error('Gagal memuat isi:', (e as Error).message);
    return null;
  }
}

/* ---------- Pembantu tampilan ---------- */
export const BERITA_PER_HALAMAN = 9;
export const ALBUM_PER_HALAMAN = 24;
export const tanggalPanjang = (x: string) => (/^\d{4}-\d{2}-\d{2}$/.test(x) ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(x + 'T00:00:00Z')) : '');
export const angka = (x: number) => new Intl.NumberFormat('id-ID').format(x);
export const paragraf = (x: string) => x.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
export const ringkas = (x: string, batas = 130) => {
  const s = x.replace(/\s+/g, ' ').trim();
  return s.length <= batas ? s : s.slice(0, Math.max(s.lastIndexOf(' ', batas), 20)) + '…';
};
export const nomorWa = (x: string) => {
  const d = x.replace(/\D/g, '').replace(/^0/, '62');
  return /^62\d{8,13}$/.test(d) ? d : '';
};
export const tautanWa = (x: string, pesan: string) => `https://wa.me/${nomorWa(x)}?text=${encodeURIComponent(pesan)}`;
export const tautanPeta = (maps: string) =>
  /^https:\/\/(maps\.app\.goo\.gl|www\.google\.com\/maps|maps\.google\.com|goo\.gl\/maps)[/?]/.test(maps) ? maps
    : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Kantor Desa Padang Ratu, Gedong Tataan, Pesawaran');

export { alamatFoto } from './foto';

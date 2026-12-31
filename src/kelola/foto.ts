import { FOTO_BAWAAN } from '../lib/foto';
import { lempar, sb } from './dasar';

// Foto digambar ulang di HP: ukurannya mengecil dan data di dalamnya (lokasi GPS, jenis HP) hilang.
async function gambar(berkas: File, wajah = false): Promise<Record<string, Blob>> {
  let g: ImageBitmap;
  try { g = await createImageBitmap(berkas, { imageOrientation: 'from-image' }); } catch { throw new Error(`Foto "${berkas.name}" tidak bisa dibaca. Coba format JPG atau PNG.`); }
  const jadi = (l: number, t: number, x = 0, y = 0, sl = g.width, st = g.height, mutu = 0.82) => new Promise<Blob>((ok, no) => {
    const c = document.createElement('canvas'); c.width = Math.round(l); c.height = Math.round(t);
    const k = c.getContext('2d')!; k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height);
    k.imageSmoothingQuality = 'high'; k.drawImage(g, x, y, sl, st, 0, 0, c.width, c.height);
    c.toBlob((b) => (b ? ok(b) : no(new Error('Foto gagal diproses.'))), 'image/jpeg', mutu);
  });
  const skala = (maks: number) => Math.min(1, maks / Math.max(g.width, g.height));
  const biasa = (maks: number) => jadi(g.width * skala(maks), g.height * skala(maks));
  const r = 1200 / 630, sl = Math.min(g.width, g.height * r), st = sl / r; // potongan tengah untuk kartu tautan WhatsApp
  if (wajah) { // Foto orang: potongan kotak, sedikit ke atas supaya kepala tidak terpotong
    const s = Math.min(g.width, g.height), u = Math.min(480, s), k = await jadi(u, u, (g.width - s) / 2, (g.height - s) * 0.15, s, s);
    g.close();
    return { '1600': k, '800': k, og: k };
  }
  const hasil = { '1600': await biasa(1600), '800': await biasa(800), og: await jadi(1200, 630, (g.width - sl) / 2, (g.height - st) / 2, sl, st, 0.78) };
  g.close();
  return hasil;
}
export const UKURAN = ['1600', '800', 'og'];
export const berkasFoto = (id: string) => UKURAN.map((u) => `${id}/${u}.jpg`);
export async function unggah(berkas: File, wajah = false): Promise<string> {
  const id = crypto.randomUUID();
  const isi = await gambar(berkas, wajah);
  for (const u of UKURAN) lempar(await sb.storage.from('foto').upload(`${id}/${u}.jpg`, isi[u], { contentType: 'image/jpeg', cacheControl: '86400' }));
  return id;
}
export const buang = (id: string[]) => (id.length ? sb.storage.from('foto').remove(id.flatMap(berkasFoto)) : Promise.resolve());

const alamat = new Map<string, { sampai: number; url: string }>();
/** Alamat sementara untuk melihat foto yang belum tayang. */
export async function lihat(id: string[]): Promise<Record<string, string>> {
  const hasil: Record<string, string> = {}, perlu: string[] = [];
  for (const x of id) {
    const b = /^bawaan:(.+)$/.exec(x)?.[1];
    if (b) { if (FOTO_BAWAAN.includes(b)) hasil[x] = `/foto/${b}-400.webp`; continue; }
    const a = alamat.get(x);
    if (a && a.sampai > Date.now()) hasil[x] = a.url; else perlu.push(x);
  }
  if (perlu.length) {
    const { data } = await sb.storage.from('foto').createSignedUrls(perlu.map((x) => `${x}/800.jpg`), 3600);
    for (const d of data ?? []) if (d.signedUrl && d.path) { const x = d.path.split('/')[0]; hasil[x] = d.signedUrl; alamat.set(x, { url: d.signedUrl, sampai: Date.now() + 3e6 }); }
  }
  return hasil;
}

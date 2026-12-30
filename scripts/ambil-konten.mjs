// Mengambil berita, UMKM, dan info desa dari Google sebelum situs dibangun.
// Gagal mengambil = build berhenti, jadi situs lama tetap tayang.
import { writeFile, readdir, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const { KONTEN_URL: url, KONTEN_KUNCI: kunci } = process.env;
if (!url && !kunci) {
  console.log('[konten] KONTEN_URL belum diisi, memakai src/data/konten.json apa adanya.');
  process.exit(0);
}
const gagal = (p) => { console.error('[konten] GAGAL: ' + p); process.exit(1); };
if (!url || !kunci) gagal('KONTEN_URL dan KONTEN_KUNCI harus diisi dua-duanya.');
if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) && !process.env.KONTEN_UJI) gagal('KONTEN_URL bukan alamat web app Google yang benar.');

async function minta(aksi, tambahan = {}) {
  for (let ke = 1; ; ke++) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ kunci, aksi, ...tambahan }), signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = JSON.parse(await r.text());
      if (!j.ok) throw new Error(j.pesan || 'ditolak');
      return j;
    } catch (e) {
      if (ke >= 3) gagal(`${aksi}: ${e.message}`);
      await new Promise((s) => setTimeout(s, ke * 2000));
    }
  }
}

const teks = (v, n) => String(v ?? '').trim().slice(0, n);
const idFoto = (v) => (Array.isArray(v) ? v : []).filter((x) => /^[\w-]{10,100}$/.test(x)).slice(0, 6);
const hariIni = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const tanggalSah = (t) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || t > hariIni || t < '1945-01-01') return false;
  const d = new Date(t + 'T00:00:00Z');
  return !Number.isNaN(+d) && d.toISOString().startsWith(t);
};
const slugSah = (s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s !== 'halaman';
const unik = () => { const ada = new Set(); return (s) => slugSah(s) && !ada.has(s) && !!ada.add(s); };
const lewati = (jenis, b, sebab) => { console.warn(`[konten] ${jenis} dilewati (${teks(b.judul ?? b.nama, 60) || 'tanpa judul'}): ${sebab}`); return false; };

const data = await minta('data');
if (!Array.isArray(data.berita) || !Array.isArray(data.umkm)) gagal('bentuk data tidak dikenal.');

const slugBerita = unik(), slugUmkm = unik();
const berita = data.berita
  .map((b) => ({ slug: teks(b.slug, 90), judul: teks(b.judul, 140), tanggal: teks(b.tanggal, 10), isi: teks(b.isi, 20000), foto: idFoto(b.foto), slide: b.slide === true }))
  .filter((b) => (!b.judul || !b.isi ? lewati('Berita', b, 'judul atau isi kosong') : !tanggalSah(b.tanggal) ? lewati('Berita', b, 'tanggal kosong, salah, atau di masa depan') : slugBerita(b.slug) || lewati('Berita', b, 'alamat ganda atau salah')));
const umkm = data.umkm
  .map((u) => ({ slug: teks(u.slug, 90), nama: teks(u.nama, 100), pemilik: teks(u.pemilik, 80), kategori: teks(u.kategori, 40) || 'Lainnya', deskripsi: teks(u.deskripsi, 3000), harga: teks(u.harga, 60), wa: teks(u.wa, 25), foto: idFoto(u.foto) }))
  .filter((u) => (!u.nama ? lewati('UMKM', u, 'nama kosong') : slugUmkm(u.slug) || lewati('UMKM', u, 'alamat ganda atau salah')));
const info = Object.fromEntries(Object.entries(data.info ?? {}).map(([k, v]) => [k, teks(v, 300)]));

// Foto
const dir = 'src/assets/unggahan/';
const jenisBerkas = (b) => (b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.toString('latin1', 1, 4) === 'PNG' ? 'png' : b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null);
const lama = (await readdir(dir)).filter((f) => f !== '.gitkeep');
const semua = [...berita, ...umkm];
const perlu = [...new Set(semua.flatMap((x) => x.foto))];
const nama = new Map();
const antre = [...perlu];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let id; (id = antre.shift()); ) {
    const ada = lama.find((f) => f.startsWith(id + '.'));
    if (ada) { nama.set(id, ada); continue; }
    const buf = Buffer.from((await minta('foto', { id })).base64, 'base64');
    const j = jenisBerkas(buf);
    if (!j || buf.length > 8e6) { console.warn(`[konten] foto ${id} dilewati: bukan foto atau terlalu besar`); continue; }
    await writeFile(`${dir}${id}.${j}`, buf);
    nama.set(id, `${id}.${j}`);
  }
}));
for (const f of lama) if (![...nama.values()].includes(f)) await unlink(dir + f).catch(() => {});
for (const x of semua) x.foto = x.foto.map((id) => nama.get(id)).filter(Boolean);

await writeFile('src/data/konten.json', JSON.stringify({ berita, umkm, info }, null, 2) + '\n');
console.log(`[konten] ${berita.length} berita, ${umkm.length} UMKM, ${nama.size} foto siap.`);

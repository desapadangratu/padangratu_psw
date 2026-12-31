// Cadangan satu berkas ZIP: semua isi (termasuk draf) dan semua foto. Tanpa library tambahan.
import { fotoDi } from '../lib/foto';
import { lempar, sb } from './dasar';
import { UKURAN, berkasFoto } from './foto';

const tabel = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) c = tabel[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const satukan = (b: Uint8Array[]) => { const h = new Uint8Array(b.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of b) { h.set(x, i); i += x.length; } return h; };

function buatZip(berkas: [string, Uint8Array][]) {
  const isi: Uint8Array[] = [], daftar: Uint8Array[] = []; let letak = 0;
  for (const [nama, data] of berkas) {
    const n = new TextEncoder().encode(nama), c = crc(data);
    const a = new DataView(new ArrayBuffer(30)), b = new DataView(new ArrayBuffer(46));
    a.setUint32(0, 0x04034b50, true); a.setUint16(4, 20, true); a.setUint16(6, 0x800, true); a.setUint16(12, 0x21, true); a.setUint32(14, c, true); a.setUint32(18, data.length, true); a.setUint32(22, data.length, true); a.setUint16(26, n.length, true);
    b.setUint32(0, 0x02014b50, true); b.setUint16(4, 20, true); b.setUint16(6, 20, true); b.setUint16(8, 0x800, true); b.setUint16(14, 0x21, true); b.setUint32(16, c, true); b.setUint32(20, data.length, true); b.setUint32(24, data.length, true); b.setUint16(28, n.length, true); b.setUint32(42, letak, true);
    isi.push(new Uint8Array(a.buffer), n, data); daftar.push(new Uint8Array(b.buffer), n); letak += 30 + n.length + data.length;
  }
  const d = satukan(daftar), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, berkas.length, true); e.setUint16(10, berkas.length, true); e.setUint32(12, d.length, true); e.setUint32(16, letak, true);
  return new Blob([...isi, d, new Uint8Array(e.buffer)] as BlobPart[], { type: 'application/zip' });
}
function bacaZip(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), h = new Map<string, Uint8Array>(); let i = 0;
  while (i + 30 <= b.length && v.getUint32(i, true) === 0x04034b50) {
    if (v.getUint16(i + 8, true) !== 0) throw new Error('Berkas ini bukan cadangan asli dari halaman ini (sudah dikemas ulang).');
    const u = v.getUint32(i + 18, true), n = v.getUint16(i + 26, true), x = v.getUint16(i + 28, true), m = i + 30 + n + x;
    const data = b.subarray(m, m + u);
    if (data.length !== u || crc(data) !== v.getUint32(i + 14, true)) throw new Error('Berkas cadangan rusak.');
    h.set(new TextDecoder().decode(b.subarray(i + 30, i + 30 + n)), data); i = m + u;
  }
  return h;
}

async function semua(tabelnya: 'konten' | 'tayang') {
  const h: any[] = [];
  for (let i = 0; ; i += 500) { const d = lempar(await sb.from(tabelnya).select('*').order('id').range(i, i + 499)) as any[]; h.push(...d); if (d.length < 500) return h; }
}
export async function unduhCadangan(maju: (t: string) => void) {
  const konten = await semua('konten'), tayang = await semua('tayang');
  const foto = [...new Set([...konten.flatMap((k) => fotoDi(k.data)), ...tayang.flatMap((t) => t.foto)])].filter((x) => /^[0-9a-f-]{36}$/.test(x));
  const berkas: [string, Uint8Array][] = [['isi.json', new TextEncoder().encode(JSON.stringify({ versi: 1, dibuat: new Date().toISOString(), konten, tayang }, null, 1))]];
  let hilang = 0;
  for (const [i, id] of foto.entries()) {
    maju(`Mengunduh foto ${i + 1} dari ${foto.length}…`);
    for (const p of berkasFoto(id)) { const { data } = await sb.storage.from('foto').download(p); if (data) berkas.push([`foto/${p}`, new Uint8Array(await data.arrayBuffer())]); else hilang++; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(buatZip(berkas)); a.download = `cadangan-situs-desa-${new Date().toISOString().slice(0, 10)}.zip`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return { isi: konten.length, foto: foto.length, hilang };
}
export async function pulihkan(berkas: File, maju: (t: string) => void) {
  const z = bacaZip(new Uint8Array(await berkas.arrayBuffer())), j = z.get('isi.json');
  if (!j) throw new Error('Ini bukan berkas cadangan situs desa.');
  const { versi, konten, tayang } = JSON.parse(new TextDecoder().decode(j));
  if (versi !== 1 || !Array.isArray(konten) || !Array.isArray(tayang)) throw new Error('Versi cadangan tidak dikenal.');
  const foto = [...z].filter(([n]) => /^foto\/[0-9a-f-]{36}\/(1600|800|og)\.jpg$/.test(n));
  for (const [i, [n, d]] of foto.entries()) {
    maju(`Mengembalikan foto ${Math.ceil((i + 1) / UKURAN.length)} dari ${Math.ceil(foto.length / UKURAN.length)}…`);
    const { error } = await sb.storage.from('foto').upload(n.slice(5), new Blob([d as BlobPart], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
    if (error && !/exist|duplicate/i.test(error.message)) throw error;
  }
  maju('Mengembalikan tulisan…');
  lempar(await sb.from('konten').upsert(konten.map(({ id, jenis, slug, data, urutan, tanggal_kunci }: any) => ({ id, jenis, slug, data, urutan, tanggal_kunci }))));
  if (tayang.length) lempar(await sb.from('tayang').upsert(tayang.map(({ id, jenis, slug, tanggal, data }: any) => ({ id, jenis, slug, tanggal, data }))));
  for (const k of konten) if (k.status === 'turun') lempar(await sb.rpc('turunkan', { p_id: k.id }));
  return konten.length;
}

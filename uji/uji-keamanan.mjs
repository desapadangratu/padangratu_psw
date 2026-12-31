// Menguji aturan keamanan lewat API, persis seperti yang bisa dilakukan orang luar.
// Pakai proyek Supabase KHUSUS UJI, bukan yang asli: skrip ini membuat akun dan isi percobaan.
//   UJI_URL=... UJI_KUNCI=... UJI_SERVICE=... node uji/uji-keamanan.mjs
import crypto from 'node:crypto';
const URL_ = process.env.UJI_URL, KUNCI = process.env.UJI_KUNCI, SERVICE = process.env.UJI_SERVICE;
if (!URL_ || !KUNCI || !SERVICE) { console.error('Isi UJI_URL, UJI_KUNCI, dan UJI_SERVICE dulu.'); process.exit(1); }
let lulus = 0, gagal = 0;
const cek = (nama, ok, info = '') => { ok ? lulus++ : gagal++; console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${nama}${ok ? '' : '  -> ' + JSON.stringify(info).slice(0, 200)}`); };
const api = async (jalur, { token, method = 'GET', body, tipe = 'application/json', kepala = {} } = {}) => {
  const r = await fetch(URL_ + jalur, { method, headers: { apikey: KUNCI, 'Content-Type': tipe, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...kepala }, body: body === undefined ? undefined : tipe === 'application/json' ? JSON.stringify(body) : body });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t.slice(0, 80); }
  return { s: r.status, j };
};
const adminApi = (jalur, body) => fetch(URL_ + '/auth/v1/admin' + jalur, { method: 'POST', headers: { apikey: KUNCI, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
export const totp = (rahasia, t = Date.now()) => {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bit = '';
  for (const c of rahasia.replace(/=+$/, '')) bit += abc.indexOf(c).toString(2).padStart(5, '0');
  const k = Buffer.from(bit.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const h = Buffer.alloc(8); h.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const m = crypto.createHmac('sha1', k).update(h).digest(); const o = m[19] & 15;
  return String((m.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
};
const masuk = async (email, sandi) => (await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: sandi } })).j.access_token;
const naik = async (token) => {
  const f = (await api('/auth/v1/factors', { token, method: 'POST', body: { factor_type: 'totp', friendly_name: 'uji' + Date.now() } })).j;
  const c = (await api(`/auth/v1/factors/${f.id}/challenge`, { token, method: 'POST', body: {} })).j;
  const v = (await api(`/auth/v1/factors/${f.id}/verify`, { token, method: 'POST', body: { challenge_id: c.id, code: totp(f.totp.secret) } })).j;
  return { token: v.access_token, rahasia: f.totp.secret };
};
const acak = Date.now(), sandi = 'Kata-Sandi-Uji-' + acak;
const akun = {};
for (const n of ['admin', 'bukan']) akun[n] = await adminApi('/users', { email: `${n}-${acak}@uji.test`, password: sandi, email_confirm: true });
await fetch(URL_ + '/rest/v1/admins', { method: 'POST', headers: { apikey: KUNCI, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: akun.admin.id, nama: 'Admin Uji' }) }).then(async (r) => { if (!r.ok) console.log('Tambahkan admin uji lewat SQL:', await r.text()); });

const aal1 = await masuk(akun.admin.email, sandi);
const { token: aal2 } = await naik(aal1);
const { token: bukanAal2 } = await naik(await masuk(akun.bukan.email, sandi));
cek('persiapan: admin punya sesi aal1 dan aal2', !!aal1 && !!aal2 && !!bukanAal2);

const rpc = (n, token, body) => api('/rest/v1/rpc/' + n, { token, method: 'POST', body });
const isi = { judul: 'Rahasia draf', isi: 'Belum boleh dibaca', pilihan_tanggal: 'pilih', tanggal: '2026-01-10', foto: [], catatan_dalam: 'jangan bocor' };
const draf = (await rpc('simpan', aal2, { p_id: null, p_jenis: 'berita', p_data: isi })).j;
cek('admin + MFA bisa menyimpan draf', draf.status === 'draf', draf);

// Foto pada draf
const idFoto = crypto.randomUUID(), jpg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=', 'base64');
const unggah = (token, nama, tipe = 'image/jpeg') => api('/storage/v1/object/foto/' + nama, { token, method: 'POST', body: jpg, tipe });
cek('admin + MFA bisa mengunggah foto', (await unggah(aal2, `${idFoto}/1600.jpg`)).s === 200);

for (const [siapa, token] of [['pengunjung tanpa login', undefined], ['admin TANPA MFA', aal1], ['akun lain dengan MFA', bukanAal2]]) {
  const r1 = await api('/rest/v1/konten?select=*', { token });
  cek(`${siapa}: tidak bisa membaca draf`, r1.s >= 400 || (Array.isArray(r1.j) && r1.j.length === 0), r1);
  const r2 = await api('/rest/v1/konten', { token, method: 'POST', body: { jenis: 'berita', data: { judul: 'x' } } });
  cek(`${siapa}: tidak bisa menambah isi`, r2.s >= 400, r2);
  const r3 = await api('/rest/v1/tayang?jenis=eq.kontak', { token, method: 'PATCH', body: { data: { alamat: 'DIRETAS' } }, kepala: { Prefer: 'return=representation' } });
  cek(`${siapa}: tidak bisa mengubah yang tayang`, r3.s >= 400 || r3.j.length === 0, r3);
  const r4 = await api('/rest/v1/tayang?jenis=eq.slide', { token, method: 'DELETE', kepala: { Prefer: 'return=representation' } });
  cek(`${siapa}: tidak bisa menurunkan`, r4.s >= 400 || r4.j.length === 0, r4);
  for (const [n, b] of [['simpan', { p_id: null, p_jenis: 'berita', p_data: { judul: 'x' } }], ['tayangkan', { p_id: draf.id }], ['turunkan', { p_id: draf.id }], ['hapus', { p_id: draf.id }], ['atur_urutan', { p_jenis: 'slide', p_ids: [] }]]) {
    const r = await rpc(n, token, b); cek(`${siapa}: tombol ${n} ditolak`, r.s >= 400, r);
  }
  const r5 = await api('/rest/v1/admins', { token, method: 'POST', body: { user_id: akun.bukan.id, nama: 'Penyusup' } });
  cek(`${siapa}: tidak bisa menjadikan diri admin`, r5.s >= 400, r5);
  const r6 = await api('/rest/v1/admins?select=*', { token });
  cek(`${siapa}: tidak melihat daftar admin lain`, r6.s >= 400 || r6.j.every((a) => a.user_id === akun.admin.id && token === aal1), r6);
  cek(`${siapa}: tidak bisa mengunggah foto`, (await unggah(token, `${crypto.randomUUID()}/1600.jpg`)).s >= 400);
  cek(`${siapa}: tidak bisa membuka foto draf`, (await api(`/storage/v1/object/authenticated/foto/${idFoto}/1600.jpg`, { token })).s >= 400);
  const r7 = await api('/storage/v1/object/foto', { token, method: 'DELETE', body: { prefixes: [`${idFoto}/1600.jpg`] } });
  cek(`${siapa}: tidak bisa menghapus foto`, r7.s >= 400 || r7.j.length === 0, r7);
}
cek('admin dengan MFA pun tidak bisa menambah admin lewat API', (await api('/rest/v1/admins', { token: aal2, method: 'POST', body: { user_id: akun.bukan.id, nama: 'x' } })).s >= 400);
cek('pendaftaran umum tertutup', (await api('/auth/v1/signup', { method: 'POST', body: { email: `luar-${acak}@uji.test`, password: sandi } })).s >= 400);
const aal1Baru = await masuk(akun.admin.email, sandi);
cek('pencuri kata sandi tidak bisa memasang authenticator sendiri', (await api('/auth/v1/factors', { token: aal1Baru, method: 'POST', body: { factor_type: 'totp', friendly_name: 'curi' } })).s >= 400);
cek('admin TANPA MFA tidak bisa menghapus authenticator', await (async () => {
  const u = (await api('/auth/v1/user', { token: aal1Baru })).j; const f = u.factors?.find((x) => x.status === 'verified');
  return f && (await api('/auth/v1/factors/' + f.id, { token: aal1Baru, method: 'DELETE' })).s >= 400;
})());
cek('foto selain JPG ditolak', (await unggah(aal2, `${crypto.randomUUID()}/1600.jpg`, 'text/html')).s >= 400);
cek('nama berkas foto sembarangan ditolak', (await unggah(aal2, 'halaman.html')).s >= 400);

// Alur dan aturan isi
const simpan = async (data, id = null) => (await rpc('simpan', aal2, { p_id: id, p_jenis: 'berita', p_data: data })).j;
await simpan({ ...isi, foto: [idFoto] }, draf.id);
let t = await rpc('tayangkan', aal2, { p_id: draf.id }); cek('tayangkan berhasil', t.j.status === 'tayang', t);
let p = (await api(`/rest/v1/tayang?id=eq.${draf.id}&select=*`)).j[0];
cek('pengunjung melihat yang tayang, dengan tanggal pilihan', p?.tanggal === '2026-01-10', p);
cek('kolom di luar daftar tidak ikut tayang', p && !('catatan_dalam' in p.data), p);
cek('pengunjung bisa membuka foto yang tayang', (await api(`/storage/v1/object/authenticated/foto/${idFoto}/1600.jpg`)).s === 200);
await simpan({ ...isi, judul: 'Perubahan rahasia' }, draf.id);
p = (await api(`/rest/v1/tayang?id=eq.${draf.id}&select=*`)).j[0];
cek('menyimpan draf tidak mengubah yang sedang tayang', p.data.judul === 'Rahasia draf', p);
cek('yang sedang tayang tidak bisa dihapus permanen', (await rpc('hapus', aal2, { p_id: draf.id })).s >= 400);
const langsung = await api(`/rest/v1/konten?id=eq.${draf.id}`, { token: aal2, method: 'DELETE', kepala: { Prefer: 'return=representation' } });
cek('hapus langsung ke tabel juga tertahan', langsung.s >= 400 || langsung.j.length === 0, langsung);
await rpc('turunkan', aal2, { p_id: draf.id });
cek('setelah diturunkan hilang dari publik', (await api(`/rest/v1/tayang?id=eq.${draf.id}`)).j.length === 0);
const masihAda = (await api(`/storage/v1/object/authenticated/foto/${idFoto}/1600.jpg`)).s;
cek('fotonya ikut tertutup', masihAda >= 400, masihAda);
cek('hapus permanen setelah diturunkan', (await rpc('hapus', aal2, { p_id: draf.id })).s === 200);

const besok = new Date(Date.now() + 7 * 36e5 + 864e5).toISOString().slice(0, 10), hariIni = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
for (const [n, d] of [['tanggal masa depan ditolak', { tanggal: besok }], ['31 Februari ditolak', { tanggal: '2026-02-31' }], ['tanggal kosong ditolak', { tanggal: '' }], ['judul kosong ditolak', { judul: ' ' }], ['slide tanpa foto ditolak', { slide: true, foto: [] }], ['alamat foto aneh ditolak', { foto: ['https://jahat.test/x.jpg'] }]]) {
  const k = await simpan({ ...isi, ...d }); const r = await rpc('tayangkan', aal2, { p_id: k.id }); cek(n, r.s >= 400, r);
  await rpc('turunkan', aal2, { p_id: k.id }); await rpc('hapus', aal2, { p_id: k.id });
}
const h = await simpan({ judul: 'Hari ini', isi: 'x', pilihan_tanggal: 'hari-ini', foto: [] });
await rpc('tayangkan', aal2, { p_id: h.id });
cek('"Hari ini" terisi tanggal hari ini (WIB)', (await api(`/rest/v1/tayang?id=eq.${h.id}`)).j[0]?.tanggal === hariIni);
cek('"Hari ini" terkunci', (await api(`/rest/v1/konten?id=eq.${h.id}`, { token: aal2 })).j[0]?.tanggal_kunci === hariIni);
const langsungDepan = await api(`/rest/v1/tayang?id=eq.${h.id}`, { token: aal2, method: 'PATCH', body: { tanggal: besok } });
cek('tanggal masa depan juga ditolak kalau ditulis langsung', langsungDepan.s >= 400, langsungDepan);
const bentrok = await rpc('simpan', aal2, { p_id: h.id, p_jenis: 'berita', p_data: isi, p_diubah: '2020-01-01T00:00:00Z' });
cek('perubahan admin lain tidak tertimpa', bentrok.s >= 400, bentrok);
await rpc('turunkan', aal2, { p_id: h.id }); await rpc('hapus', aal2, { p_id: h.id });
const kontak = (await api('/rest/v1/tayang?jenis=eq.kontak')).j[0];
cek('halaman kontak tidak bisa diturunkan', (await rpc('turunkan', aal2, { p_id: kontak.id })).s >= 400);
console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exitCode = gagal ? 1 : 0;

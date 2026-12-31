import { fotoDi } from '../lib/foto';
import { BENTUK, type Bidang, type Jenis } from './bentuk';
import { pulihkan, unduhCadangan } from './cadangan';
import { el, kabar, kerjakan, lempar, pesan, sb, sudahDiatur, tampil, wadah, yakin } from './dasar';
import { buang, lihat, unggah } from './foto';
import { formAuthenticator, halamanKode, halamanMasuk, halamanPasang, kolom } from './masuk';

const DIAM_MENIT = 15; // keluar otomatis kalau tidak dipakai selama ini
const MAKS_JAM = 8; // paling lama sekali masuk

interface Konten { id: string; jenis: Jenis; slug: string; data: Record<string, any>; status: 'draf' | 'tayang' | 'turun'; urutan: number; tanggal_kunci: string | null; diubah: string; tayang: { data: Record<string, any>; tanggal: string | null } | null }

/* ---------- Masuk dan keluar ---------- */
let nama = '', masukApp = false, terakhir = Date.now();
let simpanDulu: (() => Promise<void>) | null = null; // diisi formulir yang punya perubahan belum disimpan
let kotor = () => false;

async function keluar(catatan = '') {
  masukApp = false; simpanDulu = null; kotor = () => false;
  sessionStorage.removeItem('kelola-mulai');
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  history.replaceState(null, '', location.pathname);
  halamanMasuk(tentukan, catatan);
}
async function tentukan() {
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return halamanMasuk(tentukan);
    const { data: saya, error } = await sb.from('admins').select('nama').eq('user_id', session.user.id).maybeSingle();
    if (error) throw error;
    if (!saya) return keluar('Akun ini belum terdaftar sebagai admin situs desa.');
    const a = lempar(await sb.auth.mfa.getAuthenticatorAssuranceLevel())!;
    if (a.nextLevel !== 'aal2') return await halamanPasang(tentukan, () => void keluar());
    if (a.currentLevel !== 'aal2') return await halamanKode(tentukan, () => void keluar());
    nama = saya.nama; masukApp = true; terakhir = Date.now();
    if (!sessionStorage.getItem('kelola-mulai')) sessionStorage.setItem('kelola-mulai', String(Date.now()));
    await rute();
  } catch (e) {
    tampil(el('div', { className: 'masuk' }, el('h1', {}, 'Belum bisa dibuka'), el('p', {}, pesan(e)), el('button', { className: 'tombol', onclick: () => void tentukan() }, 'Coba lagi'), el('button', { className: 'tautan', onclick: () => void keluar() }, 'Keluar')));
  }
}
for (const h of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) addEventListener(h, () => { terakhir = Date.now(); }, { passive: true });
let memeriksa = false;
async function periksaDiam() {
  if (!masukApp || memeriksa || document.body.classList.contains('sibuk')) return;
  const diam = Date.now() - terakhir, lama = Date.now() - Number(sessionStorage.getItem('kelola-mulai') ?? Date.now());
  const sebab = diam > DIAM_MENIT * 60_000 ? `Kamu keluar otomatis karena ${DIAM_MENIT} menit tidak dipakai.` : lama > MAKS_JAM * 3_600_000 ? 'Sesi sudah terlalu lama. Masuk lagi.' : '';
  if (!sebab) return;
  memeriksa = true;
  let tambahan = '';
  if (simpanDulu && kotor()) tambahan = await simpanDulu().then(() => ' Tulisanmu sudah disimpan sebagai draf.', () => ' Tulisan terakhir gagal disimpan.');
  await keluar(sebab + tambahan);
  memeriksa = false;
}
setInterval(periksaDiam, 10_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void periksaDiam(); });
addEventListener('beforeunload', (e) => { if (kotor()) e.preventDefault(); });

/* ---------- Rute: #/menu, #/berita, #/berita/baru, #/berita/<id> ---------- */
let lama = location.hash;
addEventListener('hashchange', async () => {
  if (!masukApp || location.hash === lama) return;
  if (kotor() && !(await yakin('Tinggalkan halaman ini?', 'Perubahan yang belum disimpan akan hilang.', 'Tinggalkan', true))) { history.pushState(null, '', lama || '#/'); return; }
  void rute();
});
const buka = (h: string) => { if (location.hash === h) void rute(); else location.hash = h; };
async function rute() {
  lama = location.hash; kotor = () => false; simpanDulu = null;
  const [, a = '', b = ''] = location.hash.split('/');
  try {
    if (a === 'beranda') await halamanDaftar('Beranda', ['slide', 'potensi']);
    else if (a === 'akun') halamanAkun();
    else if (a in BENTUK) {
      const j = a as Jenis;
      if (BENTUK[j].tunggal) { const k = (await daftar(j))[0]; halamanUbah(j, k); }
      else if (!b) await halamanDaftar(BENTUK[j].nama, [j]);
      else halamanUbah(j, b === 'baru' ? undefined : (await daftar(j)).find((x) => x.id === b) ?? gagal('Isi ini sudah tidak ada.'));
    } else halamanMenu();
  } catch (e) { kabar(pesan(e), true); if (a) halamanMenu(); }
}
const gagal = (t: string): never => { throw new Error(t); };
const kerangka = (judul: string, kembali: string, ...isi: (Node | Node[])[]) => tampil(
  el('header', { className: 'atas' }, el('a', { className: 'kembali', href: kembali }, '← Kembali'), el('h1', {}, judul)), ...isi.flat());

function halamanMenu() {
  const menu: [string, string, string][] = [['beranda', 'Beranda', 'Slide dan potensi desa'], ['berita', 'Berita', 'Kabar dan dokumentasi kegiatan'], ['agenda', 'Kegiatan mendatang', 'Jadwal kegiatan desa'], ['galeri', 'Galeri', 'Album foto kegiatan'], ['umkm', 'UMKM', 'Produk warga'], ['profil', 'Profil Desa', 'Sejarah, penduduk, wilayah'], ['pemerintah', 'Pemerintah Desa', 'Perangkat, kepala dusun, BPD'], ['kontak', 'Kontak', 'Alamat, jam pelayanan, nomor']];
  tampil(el('header', { className: 'atas' }, el('p', {}, `Halo, ${nama}`), el('h1', {}, 'Mau mengubah apa?')),
    el('nav', { className: 'menu', ariaLabel: 'Menu kelola' }, menu.map(([h, j, t]) => el('a', { href: `#/${h}` }, el('b', {}, j), el('span', {}, t)))),
    el('div', { className: 'aksi bawah' }, el('a', { className: 'tombol garis', href: '/', target: '_blank', rel: 'noopener' }, 'Lihat situs'), el('a', { className: 'tombol garis', href: '#/akun' }, 'Akun dan cadangan'), el('button', { type: 'button', className: 'tombol garis', onclick: () => void keluar('Kamu sudah keluar.') }, 'Keluar')));
}

/* ---------- Daftar ---------- */
const daftar = async (j: Jenis) => {
  const d = lempar(await sb.from('konten').select('id,jenis,slug,data,status,urutan,tanggal_kunci,diubah,tayang(data,tanggal)').eq('jenis', j).order('urutan').limit(1000)) as unknown as Konten[];
  return BENTUK[j].bertanggal ? d.sort((a, b) => tanggalnya(b).localeCompare(tanggalnya(a)) || b.diubah.localeCompare(a.diubah)) : d;
};
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const tanggalnya = (k: Konten): string => (k.data.pilihan_tanggal === 'pilih' ? k.data.tanggal : k.tanggal_kunci) || hariIni();
const bacaTanggal = (t: string) => (/^\d{4}-\d{2}-\d{2}$/.test(t) ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(t + 'T00:00:00Z')) : '');
const samakan = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const berbeda = (k: Konten) => {
  if (!k.tayang) return false;
  const abaikan = ['pilihan_tanggal', 'tanggal'];
  return Object.keys({ ...k.data, ...k.tayang.data }).some((x) => !abaikan.includes(x) && samakan(k.data[x]) !== samakan(k.tayang!.data[x])) || (BENTUK[k.jenis].bertanggal && tanggalnya(k) !== k.tayang.tanggal);
};
const status = (k: Konten): [string, string] => (k.status === 'tayang' ? (berbeda(k) ? ['ubah', 'Tayang, ada perubahan yang belum ditayangkan'] : ['tayang', 'Tayang']) : k.status === 'turun' ? ['turun', 'Diturunkan'] : ['draf', 'Draf']);
const tanda = (k: Konten) => { const [c, t] = status(k); return el('span', { className: 'tanda ' + c }, t); };

async function halamanDaftar(judul: string, jenis: Jenis[]) {
  const bagian = await Promise.all(jenis.map(async (j) => {
    const b = BENTUK[j], isi = await daftar(j), gb = await lihat(isi.map((k) => k.data.foto?.[0]).filter(Boolean));
    const geser = (i: number, d: number) => void kerjakan('Mengatur urutan…', async () => {
      const id = isi.map((k) => k.id); [id[i], id[i + d]] = [id[i + d], id[i]];
      lempar(await sb.rpc('atur_urutan', { p_jenis: j, p_ids: id })); await rute();
    });
    return el('section', { className: 'daftar-isi' }, el('div', { className: 'kepala-daftar' }, jenis.length > 1 && el('h2', {}, b.nama), el('a', { className: 'tombol', href: `#/${j}/baru` }, `Tambah ${b.satu}`)),
      isi.length ? el('ul', {}, isi.map((k, i) => el('li', {},
        el('a', { href: `#/${j}/${k.id}` }, gb[k.data.foto?.[0]] ? el('img', { src: gb[k.data.foto[0]], alt: '', loading: 'lazy' }) : el('i', {}),
          el('span', {}, el('b', {}, k.data[b.judul] || `(${b.satu} tanpa judul)`), b.bertanggal && el('small', {}, bacaTanggal(tanggalnya(k))), tanda(k))),
        b.bertahap && isi.length > 1 && el('div', { className: 'geser' }, el('button', { type: 'button', disabled: i === 0, ariaLabel: 'Pindah ke atas', onclick: () => geser(i, -1) }, '↑'), el('button', { type: 'button', disabled: i === isi.length - 1, ariaLabel: 'Pindah ke bawah', onclick: () => geser(i, 1) }, '↓')))))
        : el('p', { className: 'sepi' }, `Belum ada ${b.satu}.`));
  }));
  kerangka(judul, '#/', bagian);
}

/* ---------- Formulir ---------- */
const ambil = (o: any, k: string) => k.split('.').reduce((x, y) => x?.[y], o);
const taruh = (o: any, k: string, v: any) => { const p = k.split('.'), z = p.pop()!; let x = o; for (const y of p) x = x[y] ??= {}; x[z] = v; };

function halamanUbah(j: Jenis, awal?: Konten) {
  const b = BENTUK[j];
  let k = awal;
  const data: Record<string, any> = structuredClone(k?.data ?? b.kosong);
  let tersimpan = samakan(data);
  const baruDiunggah = new Set<string>();
  kotor = () => samakan(data) !== tersimpan;

  const buatBidang = (f: Bidang): Node => {
    const id = 'f-' + f.k.replace('.', '-'), nilai = ambil(data, f.k);
    const bantuan = f.bantuan && el('small', {}, f.bantuan);
    const bungkus = (isi: Node) => el('div', { className: 'bidang' }, el('label', { htmlFor: id }, f.label, f.wajib && el('em', {}, ' (wajib)')), bantuan, isi);
    switch (f.tipe) {
      case 'teks': return bungkus(el('input', { id, type: f.ketik ?? 'text', value: nilai ?? '', maxLength: f.batas ?? 200, placeholder: f.contoh ?? '', oninput: (e: any) => taruh(data, f.k, e.target.value) }));
      case 'panjang': return bungkus(el('textarea', { id, value: nilai ?? '', maxLength: f.batas ?? 2000, placeholder: f.contoh ?? '', rows: (f.batas ?? 0) > 1000 ? 9 : 3, oninput: (e: any) => taruh(data, f.k, e.target.value) }));
      case 'angka': return bungkus(el('input', { id, inputMode: 'numeric', value: nilai ?? '', maxLength: 9, oninput: (e: any) => { e.target.value = e.target.value.replace(/\D/g, ''); taruh(data, f.k, Number(e.target.value) || 0); } }));
      case 'pilih': return bungkus(el('select', { id, onchange: (e: any) => taruh(data, f.k, e.target.value) }, (f.pilihan ?? []).map(([v, t]) => el('option', { value: v, selected: v === nilai }, t))));
      case 'centang': return el('label', { className: 'centang' }, el('input', { id, type: 'checkbox', checked: !!nilai, onchange: (e: any) => taruh(data, f.k, e.target.checked) }), f.label);
      case 'tanggal-agenda': return bungkus(el('input', { id, type: 'date', min: hariIni(), value: nilai ?? '', oninput: (e: any) => { data.tanggal = e.target.value; } }));
      case 'tanggal': {
        const t = el('input', { type: 'date', id, max: hariIni(), min: '1945-01-01', value: data.tanggal ?? '', ariaLabel: 'Pilih tanggal kegiatan', hidden: data.pilihan_tanggal !== 'pilih', oninput: (e: any) => { data.tanggal = e.target.value; } });
        const pilih = (v: string, teks: string) => el('label', { className: 'centang' }, el('input', { type: 'radio', name: 'pilihan-tanggal', checked: data.pilihan_tanggal === v, onchange: () => { data.pilihan_tanggal = v; t.hidden = v !== 'pilih'; if (v === 'pilih') t.focus(); } }), teks);
        return el('fieldset', { className: 'bidang' }, el('legend', {}, f.label), pilih('hari-ini', k?.tanggal_kunci ? `Tetap ${bacaTanggal(k.tanggal_kunci)} (dikunci saat pertama tayang)` : 'Hari ini (dikunci saat pertama ditayangkan)'), pilih('pilih', 'Pilih tanggal lain, untuk kegiatan yang sudah lewat'), t);
      }
      case 'foto': return bidangFoto(f, id, bungkus);
      case 'dusun': return el('fieldset', { className: 'bidang baris' }, el('legend', {}, f.label), bantuan, (Array.isArray(nilai) ? nilai : []).map((d: any) => el('div', { className: 'satu-baris' }, el('b', {}, d.nama),
        ...(['jiwa', 'kk'] as const).map((x) => el('label', {}, x === 'jiwa' ? 'Jiwa' : 'KK', el('input', { inputMode: 'numeric', maxLength: 7, value: d[x] ?? 0, oninput: (e: any) => { e.target.value = e.target.value.replace(/\D/g, ''); d[x] = Number(e.target.value) || 0; } }))))));
      case 'baris': return bidangBaris(f, bantuan);
    }
  };
  const bidangBaris = (f: Bidang, bantuan: any) => {
    const isi: string[][] = Array.isArray(ambil(data, f.k)) ? ambil(data, f.k) : []; taruh(data, f.k, isi);
    const w = el('div', {});
    const fotoOrang = (r: string[], i: number) => {
      const w = el('div', { className: 'foto-orang' }), siapa = () => r[0] || `baris ${i + 1}`;
      const pilih = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => void kerjakan('Mengecilkan dan mengunggah foto…', async () => {
        const x = pilih.files?.[0]; pilih.value = ''; if (!x) return;
        const n = await unggah(x, true); baruDiunggah.add(n); r[2] = n; await isiFoto();
      }) });
      const isiFoto = async () => {
        const u = r[2] ? (await lihat([r[2]]))[r[2]] : '';
        w.replaceChildren(...[u ? el('img', { src: u, alt: `Foto ${siapa()}` }) : el('span', {}, r[2] ? 'Foto tidak ditemukan' : 'Tanpa foto'),
          el('button', { type: 'button', ariaLabel: `${r[2] ? 'Ganti' : 'Pilih'} foto ${siapa()}`, onclick: () => pilih.click() }, r[2] ? 'Ganti foto' : 'Pilih foto'),
          r[2] && el('button', { type: 'button', ariaLabel: `Hapus foto ${siapa()}`, onclick: () => { r.length = 2; void isiFoto(); } }, 'Hapus foto'), pilih].filter((x): x is HTMLElement => !!x));
      };
      void isiFoto();
      return w;
    };
    const gambar = (fokus = -1) => {
      w.replaceChildren(...isi.map((r, i) => el('div', { className: 'satu-baris' }, ...(f.kolom ?? []).map((n, x) => (f.tetap && x === 0 ? el('b', {}, r[0]) : el('label', {}, n, el('input', { value: r[x] ?? '', maxLength: 120, oninput: (e: any) => { r[x] = e.target.value; } })))),
        f.berfoto && fotoOrang(r, i),
        !f.tetap && el('div', { className: 'geser' }, el('button', { type: 'button', disabled: i === 0, ariaLabel: `Naikkan baris ${i + 1}`, onclick: () => { [isi[i - 1], isi[i]] = [isi[i], isi[i - 1]]; gambar(); } }, '↑'), el('button', { type: 'button', disabled: i === isi.length - 1, ariaLabel: `Turunkan baris ${i + 1}`, onclick: () => { [isi[i + 1], isi[i]] = [isi[i], isi[i + 1]]; gambar(); } }, '↓'), el('button', { type: 'button', ariaLabel: `Hapus baris ${i + 1}`, onclick: () => { isi.splice(i, 1); gambar(); } }, f.berfoto ? 'Hapus orang ini' : 'Hapus')))));
      if (fokus >= 0) w.children[fokus]?.querySelector('input')?.focus();
    };
    gambar();
    return el('fieldset', { className: 'bidang baris' }, el('legend', {}, f.label), bantuan, w, !f.tetap && el('button', { type: 'button', className: 'tombol garis kecil', onclick: () => { isi.push((f.kolom ?? []).map(() => '')); gambar(isi.length - 1); } }, 'Tambah baris'));
  };
  const bidangFoto = (f: Bidang, id: string, bungkus: (n: Node) => Node) => {
    const batas = f.batas ?? 1, w = el('div', { className: 'foto-foto' });
    const isi = (): string[] => (data.foto ??= []);
    const pilih = el('input', { id, type: 'file', accept: 'image/*', multiple: batas > 1, onchange: () => void kerjakan('Mengecilkan dan mengunggah foto…', async () => {
      const semua = [...(pilih.files ?? [])]; pilih.value = '';
      if (batas === 1 && semua.length) isi().length = 0;
      const muat = semua.slice(0, batas - isi().length);
      const kabarnya = document.querySelector('.kabar');
      try { for (const [i, x] of muat.entries()) { if (kabarnya && muat.length > 1) kabarnya.textContent = `Mengunggah foto ${i + 1} dari ${muat.length}…`; const n = await unggah(x); baruDiunggah.add(n); isi().push(n); } } finally { await gambar(); }
      if (muat.length < semua.length) kabar(`Hanya ${batas} foto yang dipakai.`);
    }) });
    const gambar = async () => {
      const u = await lihat(isi());
      w.replaceChildren(...isi().map((x, i) => el('figure', {}, u[x] ? el('img', { src: u[x], alt: `Foto ${i + 1}` }) : el('span', {}, 'Foto tidak ditemukan'),
        el('div', {}, i > 0 && el('button', { type: 'button', onclick: () => { isi().splice(i, 1); isi().unshift(x); void gambar(); } }, 'Jadikan sampul'), el('button', { type: 'button', onclick: () => { isi().splice(i, 1); void gambar(); } }, 'Hapus')))));
    };
    void gambar();
    return bungkus(el('div', {}, w, pilih));
  };

  const simpan = async () => {
    const h = lempar(await sb.rpc('simpan', { p_id: k?.id ?? null, p_jenis: j, p_data: data, p_diubah: k?.diubah ?? null })) as Konten;
    const baru = !k;
    k = { ...h, tayang: k?.tayang ?? null };
    tersimpan = samakan(data);
    // Foto yang diunggah lalu tidak jadi dipakai langsung dibuang
    const sisa = [...baruDiunggah].filter((x) => !fotoDi(data).includes(x)); baruDiunggah.clear(); if (sisa.length) await buang(sisa);
    if (baru && !b.tunggal) { lama = `#/${j}/${k.id}`; history.replaceState(null, '', lama); }
    return k;
  };
  simpanDulu = async () => { await simpan(); };
  const segarkan = async () => { const x = (await daftar(j)).find((y) => y.id === k!.id); if (x) { k = x; gambarAksi(); } };
  const kembali = b.tunggal ? '#/' : j === 'slide' || j === 'potensi' ? '#/beranda' : `#/${j}`;

  const aksi = el('div', { className: 'aksi-ubah' }), keadaan = el('div', { className: 'keadaan' });
  const gambarAksi = () => {
    keadaan.replaceChildren(...(k ? [tanda(k)] : []));
    aksi.replaceChildren(...[
      el('button', { type: 'button', className: 'tombol', onclick: () => void kerjakan('Menayangkan…', async () => { await simpan(); lempar(await sb.rpc('tayangkan', { p_id: k!.id })); await segarkan(); if (b.bertanggal) gambarFormulir(); kabar('Sudah tayang. Pengunjung melihatnya paling lama 30 detik lagi.'); }) }, k?.status === 'tayang' ? 'Tayangkan perubahan' : 'Tayangkan'),
      el('button', { type: 'button', className: 'tombol garis', onclick: () => void kerjakan('Menyimpan…', async () => { await simpan(); await segarkan(); kabar(k!.status === 'tayang' ? 'Tersimpan sebagai draf. Yang tampil di situs belum berubah.' : 'Draf tersimpan. Belum tampil di situs.'); }) }, 'Simpan draf'),
      el('button', { type: 'button', className: 'tombol garis', onclick: () => void pratinjau() }, 'Pratinjau'),
      k && !b.tunggal && k.status !== 'turun' && el('button', { type: 'button', className: 'tombol garis', onclick: async () => {
        if (!(await yakin(`Turunkan ${b.satu} ini?`, k!.status === 'tayang' ? 'Pengunjung tidak bisa melihatnya lagi. Isinya tetap ada di sini dan bisa ditayangkan lagi.' : 'Drafnya dipindahkan ke Diturunkan. Setelah itu bisa dihapus permanen.', 'Turunkan'))) return;
        await kerjakan('Menurunkan…', async () => { lempar(await sb.rpc('turunkan', { p_id: k!.id })); await segarkan(); kabar('Sudah diturunkan.'); });
      } }, 'Turunkan'),
      k && !b.tunggal && k.status === 'turun' && el('button', { type: 'button', className: 'tombol garis bahaya', onclick: async () => {
        if (!(await yakin('Hapus permanen?', `"${k!.data[b.judul] || 'Isi ini'}" dan fotonya akan hilang selamanya dan tidak bisa dikembalikan.`, 'Hapus permanen', true))) return;
        await kerjakan('Menghapus…', async () => { const foto = lempar(await sb.rpc('hapus', { p_id: k!.id })) as string[]; await buang([...foto, ...baruDiunggah]); kotor = () => false; kabar('Sudah dihapus permanen.'); buka(kembali); });
      } }, 'Hapus permanen'),
    ].filter((x): x is HTMLButtonElement => !!x));
  };
  // Tab dibuka lewat formulir POST supaya token tidak muncul di alamat
  const pratinjau = async () => {
    const tujuan = 'pratinjau-' + Date.now(), tab = open('about:blank', tujuan);
    const ok = await kerjakan('Menyiapkan pratinjau…', async () => {
      await simpan(); await segarkan();
      const { data: { session } } = await sb.auth.getSession();
      const f = el('form', { method: 'POST', action: '/kelola-desa/pratinjau/', target: tujuan }, el('input', { type: 'hidden', name: 'token', value: session!.access_token }), el('input', { type: 'hidden', name: 'id', value: k!.id }));
      document.body.append(f); f.submit(); f.remove();
      return true;
    });
    if (!ok) tab?.close(); else if (!tab) kabar('Browser memblokir tab baru. Izinkan pop-up untuk situs ini.', true);
  };
  const formulir = el('div', { className: 'formulir' });
  const gambarFormulir = () => formulir.replaceChildren(...b.bidang.map(buatBidang));
  gambarFormulir(); gambarAksi();
  kerangka(b.tunggal ? b.nama : k ? `Ubah ${b.satu}` : `Tambah ${b.satu}`, kembali, keadaan, formulir, aksi);
}

/* ---------- Akun dan cadangan ---------- */
function halamanAkun() {
  const s1 = kolom('Kata sandi baru', { name: 'baru', type: 'password', autocomplete: 'new-password', minLength: 12 }, 'Minimal 12 karakter. Kalimat pendek lebih mudah diingat.'), s2 = kolom('Ulangi kata sandi baru', { name: 'ulang', type: 'password', autocomplete: 'new-password' });
  const tempat = el('div', {}), berkas = el('input', { type: 'file', accept: '.zip', id: 'berkas-cadangan', onchange: async () => {
    const f = berkas.files?.[0]; berkas.value = '';
    if (!f || !(await yakin('Pulihkan dari cadangan?', 'Isi yang sama akan kembali seperti saat cadangan dibuat. Isi yang dibuat setelahnya tetap ada.', 'Pulihkan', true))) return;
    const n = await kerjakan('Memulihkan…', () => pulihkan(f, maju)); if (n !== undefined) kabar(`${n} isi sudah dipulihkan.`);
  } });
  const maju = (t: string) => { const k = document.querySelector('.kabar'); if (k) k.textContent = t; };
  kerangka('Akun dan cadangan', '#/',
    el('section', { className: 'kotak' }, el('h2', {}, 'Cadangan'), el('p', {}, 'Unduh sebulan sekali dan simpan di komputer kantor atau flashdisk. Berkasnya memuat draf, jadi jangan dibagikan.'),
      el('button', { type: 'button', className: 'tombol', onclick: () => void kerjakan('Menyiapkan cadangan…', async () => { const h = await unduhCadangan(maju); kabar(`Cadangan berisi ${h.isi} isi dan ${h.foto} foto.${h.hilang ? ` ${h.hilang} berkas foto tidak ditemukan.` : ''}`, !!h.hilang); }) }, 'Unduh cadangan'),
      el('details', {}, el('summary', {}, 'Pulihkan dari cadangan'), el('label', { htmlFor: 'berkas-cadangan' }, 'Pilih berkas ZIP cadangan'), berkas)),
    el('section', { className: 'kotak' }, el('h2', {}, 'Ganti kata sandi'), el('form', { onsubmit: (e: Event) => {
      e.preventDefault();
      void kerjakan('Menyimpan…', async () => { if (s1.i.value !== s2.i.value) throw new Error('Kedua kata sandi tidak sama. Ketik ulang.'); lempar(await sb.auth.updateUser({ password: s1.i.value })); s1.i.value = s2.i.value = ''; kabar('Kata sandi sudah diganti.'); });
    } }, s1.wadah, s2.wadah, el('button', { className: 'tombol' }, 'Ganti kata sandi'))),
    el('section', { className: 'kotak' }, el('h2', {}, 'Authenticator cadangan'), el('p', {}, 'Pasang juga di HP kedua. Kalau HP utama hilang, kamu tetap bisa masuk.'),
      el('button', { type: 'button', className: 'tombol garis', onclick: () => void kerjakan('Menyiapkan…', async () => { tempat.replaceChildren(await formAuthenticator('HP cadangan', () => { tempat.replaceChildren(); kabar('Authenticator cadangan terpasang.'); })); }) }, 'Pasang di HP lain'), tempat));
}

if (!sudahDiatur) tampil(el('div', { className: 'masuk' }, el('h1', {}, 'Belum tersambung ke Supabase'), el('p', {}, 'Isi SUPABASE_URL dan SUPABASE_KUNCI di cloudflare.config.ts dulu. Langkahnya ada di README.md.')));
else void tentukan();
void wadah;

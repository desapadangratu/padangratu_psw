// Animasi peta: zoom out cepat dari sekitar Gedong Tataan > Kabupaten > Kecamatan > Desa > segmen dusun.
// Ubah durasinya di sini (milidetik).
const KELUAR_MS = 900; // lama zoom out pembuka sampai seluruh Pesawaran tampak
const ZOOM_MS = 3000; // lama satu kali zoom
const TAHAN_MS = 1500; // lama wilayah dan tulisannya diam sebelum lanjut
const BALIK_MS = 3000; // setelah tombol Kabupaten/Kecamatan diklik: jeda sebelum zoom in lagi
const MUDAR_MS = 400; // lama tulisan muncul (sama dengan transisi .besar di Peta.astro)
const TERLIHAT = 0.5; // bagian peta yang harus tampak sebelum animasi dimulai, tanpa menunggu gulir berhenti

type Kotak = [number, number, number, number];
type Tahap = 1 | 2 | 3 | 4; // 4 = desa yang sudah terbagi menjadi segmen dusun
const tenang = matchMedia('(prefers-reduced-motion: reduce)');
const jeda = (ms: number) => new Promise<void>((s) => setTimeout(s, ms));

for (const kartu of document.querySelectorAll<HTMLElement>('[data-peta]')) {
  const petak = kartu.closest('.petak') ?? document;
  const svg = kartu.querySelector<SVGSVGElement>(':scope > svg')!;
  const lapisDesa = svg.querySelector('.desa')!;
  const segmen = [...lapisDesa.querySelectorAll<SVGGElement>('[data-dusun]')];
  const tombolTahap = [...kartu.querySelectorAll<HTMLButtonElement>('[data-ke-tahap]')];
  const tombolDusun = [...petak.querySelectorAll<HTMLButtonElement>('[data-sorot]')];
  const asli: Kotak[] = JSON.parse(kartu.dataset.vb!).map((s: string) => s.split(' ').map(Number));

  let sesi = 0; // naik setiap ada perintah baru; langkah milik sesi lama berhenti sendiri
  let tahap: Tahap = 4;
  let zoomJalan = false;
  let menunggu = false; // belum diputar: peta masih dekat di sekitar Gedong Tataan, tanpa tulisan
  let kini: Kotak = asli[2];
  let terkunci = ''; // dusun yang sedang diklik

  // Kotak disamakan dulu perbandingannya dengan layar, supaya laju zoom rata
  const lokasi = kartu.querySelector<HTMLElement>('.lokasi')!;
  const pas = (t: Tahap): Kotak => {
    const [x, y, w, h] = asli[Math.min(t, 3) - 1];
    const g = getComputedStyle(svg);
    const lebar = svg.clientWidth - parseFloat(g.paddingLeft) - parseFloat(g.paddingRight);
    const tinggi = svg.clientHeight - parseFloat(g.paddingTop) - parseFloat(g.paddingBottom);
    // Di peta sempit kartu lokasi selebar peta, jadi denah desa memakai ruang di atasnya
    const sisih = t >= 3 && lokasi.offsetWidth > kartu.clientWidth * 0.6 ? lokasi.offsetHeight + 8 : 0;
    if (!(lebar > 0 && tinggi > sisih)) return [x, y, w, h];
    const skala = Math.max(w / lebar, h / (tinggi - sisih)); // satuan peta per piksel
    const W = lebar * skala, H = tinggi * skala;
    // Di peta lebar kartunya di pojok kiri bawah, jadi denah digeser sedikit ke kanan
    const geser = t >= 3 && !sisih ? Math.min(28 * skala, (W - w) / 2) : 0;
    return [x - (W - w) / 2 - geser, y - ((tinggi - sisih) * skala - h) / 2, W, H];
  };
  const pasang = (v: Kotak) => { kini = v; svg.setAttribute('viewBox', v.map((n) => n.toFixed(2)).join(' ')); };
  const tulis = (t: number) => { kartu.dataset.tulis = String(t); };
  // Kartu lokasi Google Maps hanya muncul saat peta sudah berada di desa
  const dekat = (ya: boolean) => kartu.toggleAttribute('data-dekat', ya);
  const aturTahap = (t: Tahap) => {
    tahap = t;
    if (t < 3) dekat(false);
    if (t === 4) dekat(true);
    kartu.dataset.tahap = String(t);
    tombolTahap.forEach((b, i) => (i + 1 === Math.min(t, 3) ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  };
  const sorot = (nama: string) => {
    lapisDesa.classList.toggle('ada-sorot', !!nama && tahap === 4);
    segmen.forEach((g) => g.classList.toggle('sorot', g.dataset.dusun === nama));
  };
  const kunci = (nama: string) => {
    terkunci = nama;
    tombolDusun.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sorot === nama)));
    sorot(nama);
  };

  /** Zoom dari posisi saat ini. Hasil false = diambil alih perintah lain. */
  const zoom = (t: Tahap, no: number, lama = ZOOM_MS) => new Promise<boolean>((selesai) => {
    const asal = kini, tuju = pas(t), r = tuju[2] / asal[2];
    if (Math.abs(1 - r) < 0.002 && Math.hypot(tuju[0] - asal[0], tuju[1] - asal[1]) < tuju[2] * 0.002) { pasang(tuju); return selesai(true); }
    zoomJalan = true;
    let mulai = 0;
    const langkah = (waktu: number) => {
      if (no !== sesi) return selesai(false);
      mulai ||= waktu;
      const p = Math.min(1, (waktu - mulai) / lama);
      if (p === 1) { zoomJalan = false; pasang(pas(t)); return selesai(true); }
      // Zoom pembuka langsung cepat lalu melambat, supaya gerakannya tertangkap mata
      const e = lama === KELUAR_MS ? 1 - (1 - p) ** 3 : p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
      const w = asal[2] * r ** e; // zoom geometris: terasa rata, titik fokus tidak bergeser
      const m = Math.abs(1 - r) < 0.002 ? e : (asal[2] - w) / (asal[2] - tuju[2]);
      const antara = (i: number) => asal[i] + (tuju[i] - asal[i]) * m;
      pasang([antara(0), antara(1), w, antara(3)]);
      requestAnimationFrame(langkah);
    };
    requestAnimationFrame(langkah);
  });
  const perintahBaru = () => { zoomJalan = false; menunggu = false; kartu.toggleAttribute('data-pembuka', false); tulis(0); return ++sesi; };

  const diamDi = (t: Tahap) => { perintahBaru(); aturTahap(t); pasang(pas(t)); tulis(t === 4 ? 0 : t); };
  const pergiKe = async (t: Tahap, no: number, tahan: number) => {
    aturTahap(t);
    if (!(await zoom(t, no))) return false;
    if (t === 3) dekat(true);
    tulis(t);
    await jeda(MUDAR_MS + tahan);
    if (no !== sesi) return false;
    tulis(0);
    return true;
  };
  const lanjutDari = async (t: Tahap, no: number) => {
    for (let i = t + 1; i <= 3; i++) if (!(await pergiKe(i as Tahap, no, TAHAN_MS))) return;
    await jeda(MUDAR_MS);
    if (no === sesi) { aturTahap(4); sorot(terkunci); }
  };

  /* ---------- Mulai begitu setengah peta terlihat ---------- */
  let sudahMain = false;
  let otomatis = false; // sedang diputar karena digulir, bukan karena tombol
  const kepala = document.querySelector('header');
  const terlihat = () => {
    if (document.hidden) return 0;
    const k = kartu.getBoundingClientRect();
    const atas = Math.max(0, kepala?.getBoundingClientRect().bottom ?? 0);
    const tampak = Math.min(k.bottom, innerHeight) - Math.max(k.top, atas);
    // Di layar pendek peta bisa lebih tinggi dari layar, jadi cukup memenuhi layarnya
    return Math.max(0, tampak) / Math.min(k.height, innerHeight - atas);
  };
  const siaga = () => { perintahBaru(); aturTahap(1); pasang(pas(2)); menunggu = true; sudahMain = false; kartu.toggleAttribute('data-pembuka', true); };
  const main = async () => {
    const no = perintahBaru();
    aturTahap(1);
    kartu.toggleAttribute('data-pembuka', true); // nama tahap disembunyikan selama tertutup warna peta
    // Tulisan mulai muncul sebelum zoom selesai, jadi lengkap dalam satu detik
    setTimeout(() => { if (no === sesi) { tulis(1); kartu.toggleAttribute('data-pembuka', false); } }, KELUAR_MS - MUDAR_MS);
    if (!(await zoom(1, no, KELUAR_MS))) return;
    await jeda(TAHAN_MS);
    if (no !== sesi) return;
    tulis(0);
    await lanjutDari(1, no);
    if (no === sesi) otomatis = false;
  };
  const cek = () => {
    if (tenang.matches) return;
    const v = terlihat();
    if (v >= TERLIHAT && !sudahMain) { sudahMain = otomatis = true; void main(); }
    // Terlewat sebelum selesai: disiapkan lagi, supaya tetap terlihat saat orangnya kembali
    else if (v === 0 && otomatis && tahap < 4) { otomatis = false; siaga(); }
  };

  /* ---------- Tombol ---------- */
  // Setelah selesai diputar sekali, sisanya lewat tombol Putar ulang
  const ulang = kartu.querySelector<HTMLButtonElement>('[data-putar-ulang]')!;
  ulang.hidden = tenang.matches;
  ulang.addEventListener('click', () => { kunci(''); sudahMain = true; otomatis = false; tombolTahap[0].focus({ preventScroll: true }); void main(); }); // tombolnya ikut hilang, jadi fokus dipindah
  for (const b of tombolTahap) {
    b.addEventListener('click', async () => {
      const t = Number(b.dataset.keTahap) as Tahap;
      sudahMain = true; otomatis = false;
      kunci('');
      if (tenang.matches) return diamDi(t === 3 ? 4 : t);
      const no = perintahBaru();
      if (await pergiKe(t, no, t === 3 ? TAHAN_MS : BALIK_MS - MUDAR_MS)) await lanjutDari(t, no);
    });
  }
  for (const b of tombolDusun) {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && tahap === 4) sorot(b.dataset.sorot!); });
    b.addEventListener('pointerleave', () => sorot(terkunci));
    b.addEventListener('click', async () => {
      kunci(terkunci === b.dataset.sorot ? '' : b.dataset.sorot!);
      if (!terkunci || tahap === 4) return;
      sudahMain = true; otomatis = false;
      if (tenang.matches) { diamDi(4); return sorot(terkunci); }
      const no = perintahBaru();
      aturTahap(3);
      if (await zoom(3, no)) { aturTahap(4); sorot(terkunci); }
    });
  }

  new ResizeObserver(() => { if (!zoomJalan) pasang(pas(menunggu ? 2 : tahap)); }).observe(svg);
  tenang.addEventListener('change', () => { if (tenang.matches) diamDi(4); });
  if (tenang.matches) pasang(pas(4));
  else {
    siaga();
    addEventListener('scroll', cek, { passive: true });
    addEventListener('resize', cek);
    document.addEventListener('visibilitychange', cek);
    cek();
  }
}

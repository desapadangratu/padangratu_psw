import './peta';
import './petaKantor';
import { bentukUbin } from '../lib/mozaik';

const pilih = <T extends Element>(s: string, akar: ParentNode = document) => [...akar.querySelectorAll<T>(s)];
const tenang = matchMedia('(prefers-reduced-motion: reduce)');

// Kilau berhenti begitu foto tiba
for (const img of pilih<HTMLImageElement>('.foto img')) {
  const siap = () => img.closest('.foto')!.classList.add('siap');
  if (img.complete) siap();
  else { img.addEventListener('load', siap, { once: true }); img.addEventListener('error', siap, { once: true }); }
}

// Muncul halus, sekali saja, hanya untuk bagian yang belum terlihat
if (!tenang.matches) {
  const io = new IntersectionObserver((e) => {
    let n = 0;
    for (const { isIntersecting, target } of e) {
      if (!isIntersecting) continue;
      const el = target as HTMLElement;
      el.style.setProperty('--jeda', `${Math.min(n++, 5) * 70}ms`);
      el.classList.add('muncul');
      el.classList.remove('tunggu');
      el.addEventListener('transitionend', () => el.classList.remove('muncul'), { once: true });
      io.unobserve(el);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of pilih<HTMLElement>('[data-muncul]')) {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('tunggu'); io.observe(el); }
  }
}

// Menu HP menutup saat tautan di halaman yang sama dipilih
const menu = document.getElementById('menu-hp');
menu?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) menu.hidePopover(); });
// Letak menu mengikuti bawah kepala halaman, yang turun saat pita Pratinjau tampil
const aturMenu = () => { if (menu) menu.style.top = `${Math.max(0, document.querySelector('header')!.getBoundingClientRect().bottom) + 8}px`; };
menu?.addEventListener('beforetoggle', aturMenu);
addEventListener('scroll', () => { if (menu?.matches(':popover-open')) aturMenu(); }, { passive: true });

// Menu Profil: terbuka saat ditunjuk tetikus atau diklik, menutup saat klik di luar atau tombol Esc
for (const d of pilih<HTMLDetailsElement>('[data-turun]')) {
  let tutup = 0, ditunjuk = false;
  d.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(tutup); if (!d.open) { d.open = true; ditunjuk = true; } } });
  d.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') tutup = window.setTimeout(() => { d.open = false; ditunjuk = false; }, 180); });
  // Klik pertama setelah terbuka karena ditunjuk tidak menutupnya lagi
  d.querySelector('summary')!.addEventListener('click', (e) => { if (ditunjuk) { e.preventDefault(); ditunjuk = false; } });
  document.addEventListener('click', (e) => { if (!d.contains(e.target as Node) || (e.target as Element).closest('[data-turun] a')) d.open = false; });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary')!.focus(); } });
  d.addEventListener('focusout', (e) => { if (e.relatedTarget && !d.contains(e.relatedTarget as Node)) d.open = false; });
}

// Slideshow Beranda
for (const akar of pilih<HTMLElement>('[data-slide]')) {
  const rel = akar.querySelector<HTMLElement>('[data-rel]')!;
  const titik = pilih<HTMLButtonElement>('[data-ke]', akar);
  const jeda = akar.querySelector<HTMLButtonElement>('[data-jeda]')!;
  const n = titik.length;
  let berhenti = tenang.matches, tahan = 0, sentuh = false, dalam = false, terlihat = true;
  const posisi = () => Math.round(rel.scrollLeft / rel.clientWidth);
  const ke = (i: number, halus = true) => rel.scrollTo({ left: i * rel.clientWidth, behavior: halus && !tenang.matches ? 'smooth' : 'instant' });
  const tampilJeda = () => {
    jeda.setAttribute('aria-pressed', String(berhenti));
    jeda.setAttribute('aria-label', berhenti ? 'Lanjutkan pergantian otomatis' : 'Jeda pergantian otomatis');
  };
  let tunda = 0;
  rel.addEventListener('scroll', () => {
    const i = posisi() % n;
    titik.forEach((t, k) => (k === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    clearTimeout(tunda);
    // Lembar terakhir adalah salinan yang pertama, jadi putarannya tidak mundur jauh
    tunda = window.setTimeout(() => { if (!sentuh && posisi() >= n) ke(0, false); }, 120);
  }, { passive: true });
  const tunggu = (ms: number) => { tahan = Date.now() + ms; };
  rel.addEventListener('touchstart', () => { sentuh = true; }, { passive: true });
  for (const h of ['touchend', 'touchcancel']) rel.addEventListener(h, () => { sentuh = false; tunggu(8000); }, { passive: true });
  rel.addEventListener('wheel', () => tunggu(8000), { passive: true });
  akar.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') dalam = true; });
  akar.addEventListener('pointerleave', () => { dalam = false; });
  const geser = (d: number) => {
    if (d < 0 && posisi() === 0) { ke(n, false); requestAnimationFrame(() => ke(n - 1)); } else ke(posisi() + d);
    tunggu(8000);
  };
  titik.forEach((t, i) => t.addEventListener('click', () => { ke(i); tunggu(8000); }));
  pilih<HTMLButtonElement>('[data-geser]', akar).forEach((b) => b.addEventListener('click', () => geser(Number(b.dataset.geser))));
  jeda.addEventListener('click', () => { berhenti = !berhenti; tampilJeda(); tunggu(0); });
  new IntersectionObserver(([e]) => { terlihat = e.isIntersecting; }, { threshold: 0.4 }).observe(akar);
  tampilJeda();
  let hitung = Date.now();
  setInterval(() => {
    const diam = berhenti || sentuh || dalam || !terlihat || document.hidden || akar.querySelector(':focus-visible') || Date.now() < tahan;
    if (diam) { hitung = Date.now(); return; }
    if (Date.now() - hitung > 5500) { hitung = Date.now(); ke(posisi() + 1); }
  }, 400);
  addEventListener('resize', () => ke(posisi(), false));
}

// Galeri: foto dibuka besar di tempat. Tanpa skrip, tautannya membuka halaman album atau berkas foto.
for (const kotak of pilih<HTMLDialogElement>('[data-besar]')) {
  const img = kotak.querySelector('img')!, hitung = kotak.querySelector<HTMLElement>('[data-hitung]')!, ket = kotak.querySelector<HTMLElement>('[data-ket]')!;
  let isi: { src: string; alt: string }[] = [], asal: HTMLElement | null = null, i = 0, x = 0;
  const ke = (n: number) => {
    i = (n + isi.length) % isi.length;
    img.classList.add('muat');
    img.src = isi[i].src; img.alt = isi[i].alt;
    hitung.textContent = `${i + 1} / ${isi.length}`;
    if (isi.length > 1) new Image().src = isi[(i + 1) % isi.length].src; // foto berikutnya disiapkan lebih dulu
  };
  const buka = (e: MouseEvent, dari: HTMLElement, daftar: typeof isi, n: number) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !daftar.length) return;
    e.preventDefault();
    isi = daftar; asal = dari;
    pilih<HTMLButtonElement>('[data-arah]', kotak).forEach((b) => { b.hidden = isi.length < 2; });
    hitung.hidden = isi.length < 2;
    ke(n); kotak.showModal();
  };
  for (const s of ['load', 'error']) img.addEventListener(s, () => img.classList.remove('muat'));
  const foto = pilih<HTMLAnchorElement>('[data-foto]');
  foto.forEach((a, n) => a.addEventListener('click', (e) => buka(e, a, foto.map((f) => ({ src: f.href, alt: f.querySelector('img')?.alt ?? '' })), n)));
  // Di daftar galeri, satu ubin berisi semua foto dari satu album
  for (const a of pilih<HTMLAnchorElement>('[data-album]')) a.addEventListener('click', (e) => {
    const judul = a.dataset.judul ?? '';
    ket.hidden = false; ket.querySelector('b')!.textContent = judul; ket.querySelector('a')!.href = a.href;
    buka(e, a, (JSON.parse(a.dataset.album!) as string[]).map((src, n) => ({ src, alt: `Foto ${n + 1}: ${judul}` })), 0);
  });
  pilih<HTMLButtonElement>('[data-arah]', kotak).forEach((b) => b.addEventListener('click', () => ke(i + Number(b.dataset.arah))));
  kotak.querySelector('[data-tutup]')!.addEventListener('click', () => kotak.close());
  kotak.addEventListener('click', (e) => { if (e.target === kotak) kotak.close(); });
  kotak.addEventListener('keydown', (e) => { if (isi.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) ke(i + (e.key === 'ArrowLeft' ? -1 : 1)); });
  // Geser dengan satu jari; dua jari tetap untuk memperbesar
  kotak.addEventListener('touchstart', (e) => { x = e.touches.length === 1 ? e.touches[0].clientX : NaN; }, { passive: true });
  kotak.addEventListener('touchend', (e) => { const d = e.changedTouches[0].clientX - x; if (isi.length > 1 && Math.abs(d) > 50 && (visualViewport?.scale ?? 1) < 1.05) ke(i + (d > 0 ? -1 : 1)); }, { passive: true });
  kotak.addEventListener('close', () => asal?.focus({ preventScroll: true }));
}

// Bagikan berita dan produk. Di HP yang dikirim gambar berbingkai; menu berbagi bawaan HP yang meneruskannya ke aplikasi.
for (const akar of pilih<HTMLElement>('[data-bagikan]')) {
  const { teks = '', tautan = '', kartu = '{}' } = akar.dataset;
  const kabar = akar.querySelector<HTMLElement>('[data-kabar]')!;
  const tombol = (cara: string) => akar.querySelector<HTMLElement>(`[data-cara="${cara}"]`)!;
  const caption = `${teks}\n${tautan}`;
  const hp = matchMedia('(pointer: coarse)').matches;
  const salin = () => navigator.clipboard ? navigator.clipboard.writeText(tautan).then(() => true, () => false) : Promise.resolve(false);
  const buat = async (tinggi: number) => (await import('./kartu')).buatKartu(JSON.parse(kartu), tinggi).catch(() => null);
  let story: File | null = null, kiriman: File | null = null;
  const bisa = (f: File | null): f is File => !!f && !!navigator.canShare?.({ files: [f] });
  // Menutup menu berbagi bukan kesalahan
  const bagi = (isi: ShareData) => navigator.share(isi).catch((e) => { if (e.name !== 'AbortError') kabar.textContent = 'Menu berbagi belum terbuka. Coba tekan sekali lagi.'; });

  // Gambar disiapkan lebih dulu, karena menu berbagi harus dibuka tepat saat tombol ditekan
  let siap: Promise<void> | undefined;
  const siapkan = () => siap ??= (async () => { story = await buat(1920); kiriman = await buat(1350); })();
  if (hp && navigator.canShare) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); siapkan(); } }, { rootMargin: '400px' }).observe(akar);

  tombol('instagram').parentElement!.hidden = false;
  tombol('instagram').addEventListener('click', async () => {
    const tersalin = salin();
    if (!story) { kabar.textContent = 'Menyiapkan gambar…'; await siapkan(); }
    const ya = (await tersalin) ? ' Tautannya sudah tersalin, tempel lewat stiker Tautan.' : '';
    if (!story) { kabar.textContent = 'Gambar belum bisa dibuat. Periksa koneksi, lalu muat ulang halaman.'; return; }
    if (hp && bisa(story)) { kabar.textContent = `Pilih Instagram, lalu Story.${ya}`; bagi({ files: [story] }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(story); a.download = story.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    kabar.textContent = `Gambar terunduh. Unggah ke Story Instagram.${ya}`;
  });
  // Gambar belum siap atau tidak didukung: tautan WhatsApp biasa yang berjalan
  tombol('whatsapp').addEventListener('click', (e) => {
    if (!hp || !bisa(kiriman)) return;
    e.preventDefault(); kabar.textContent = 'Pilih WhatsApp, lalu penerimanya.'; bagi({ files: [kiriman], text: caption });
  });
  tombol('semua').parentElement!.hidden = false;
  tombol('semua').addEventListener('click', async () => {
    if (hp && bisa(kiriman)) bagi({ files: [kiriman], text: caption });
    else if (navigator.share) bagi({ text: teks, url: tautan });
    else kabar.textContent = (await salin()) ? 'Tautan tersalin. Tempel di mana saja.' : `Salin tautan ini: ${tautan}`;
  });
}

const susunMozaik = (ubin: HTMLElement[]) => bentukUbin(ubin.length).forEach((b, n) => { ubin[n].dataset.ubin = b; });

// Saringan kategori UMKM dan galeri
for (const saring of pilih<HTMLElement>('[data-saring]')) {
  const kartu = pilih<HTMLElement>('[data-kategori]');
  const kabar = document.querySelector('[data-jumlah]');
  saring.hidden = false;
  saring.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    pilih('button', saring).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const ganti = () => {
      let n = 0;
      for (const k of kartu) { k.hidden = !!b.value && k.dataset.kategori !== b.value; k.classList.remove('tunggu'); if (!k.hidden) n++; }
      susunMozaik(kartu.filter((k) => k.matches('[data-ubin]') && !k.hidden));
      if (kabar) kabar.textContent = `${n} produk`;
    };
    document.startViewTransition && !tenang.matches ? document.startViewTransition(ganti) : ganti();
  });
}

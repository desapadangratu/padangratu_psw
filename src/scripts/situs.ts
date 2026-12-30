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

// Peta: kabupaten > kecamatan > desa, diputar setiap kali kartunya masuk layar
for (const kartu of pilih<HTMLElement>('[data-peta]')) {
  const svg = kartu.querySelector('svg')!;
  const vb: number[][] = JSON.parse(kartu.dataset.vb!).map((s: string) => s.split(' ').map(Number));
  let sesi = 0, kini = vb[2];
  const pasang = (v: number[]) => {
    kini = v;
    svg.setAttribute('viewBox', v.map((x) => x.toFixed(2)).join(' '));
    const g = getComputedStyle(svg);
    const w = svg.clientWidth, h = svg.clientHeight - parseFloat(g.paddingTop) - parseFloat(g.paddingBottom);
    svg.style.setProperty('--u', String(Math.max(v[2] / w, v[3] / h)));
  };
  const jeda = (ms: number) => new Promise((s) => setTimeout(s, ms));
  const zoom = (tuju: number[], ms: number, no: number) => new Promise<void>((selesai) => {
    const asal = kini, mulai = performance.now();
    const r = tuju[2] / asal[2];
    const langkah = (t: number) => {
      if (no !== sesi) return selesai();
      const p = Math.min(1, (t - mulai) / ms);
      const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      // Zoom geometris supaya lajunya terasa rata, titik fokus tetap menuju sasaran
      const w = asal[2] * r ** e, k = Math.abs(1 - r) < 1e-6 ? e : (asal[2] - w) / (asal[2] - tuju[2]);
      pasang([asal[0] + (tuju[0] - asal[0]) * k, asal[1] + (tuju[1] - asal[1]) * k, w, asal[3] + (tuju[3] - asal[3]) * k]);
      p < 1 ? requestAnimationFrame(langkah) : selesai();
    };
    requestAnimationFrame(langkah);
  });
  const siapkan = () => { sesi++; kartu.dataset.tahap = '1'; pasang(vb[0]); };
  const putar = async () => {
    siapkan();
    const no = sesi;
    await jeda(1300); if (no !== sesi) return;
    kartu.dataset.tahap = '2'; await zoom(vb[1], 1500, no); await jeda(1100); if (no !== sesi) return;
    kartu.dataset.tahap = '3'; await zoom(vb[2], 1500, no);
  };
  addEventListener('resize', () => pasang(kini));
  if (tenang.matches) pasang(vb[2]);
  else {
    let sudah = false;
    siapkan();
    new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.5 && !sudah) { sudah = true; void putar(); }
      else if (!e.isIntersecting && sudah) { sudah = false; siapkan(); }
    }, { threshold: [0, 0.5] }).observe(kartu);
  }
  const lapis = svg.querySelector('.t3')!;
  const tombol = pilih<HTMLButtonElement>('[data-sorot]');
  let terkunci = '';
  const sorot = (nama: string) => {
    lapis.classList.toggle('ada-sorot', !!nama);
    pilih<SVGGElement>('[data-dusun]', lapis).forEach((g) => g.classList.toggle('sorot', g.dataset.dusun === nama));
  };
  for (const b of tombol) {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') sorot(b.dataset.sorot!); });
    b.addEventListener('pointerleave', () => sorot(terkunci));
    b.addEventListener('click', () => {
      terkunci = terkunci === b.dataset.sorot ? '' : b.dataset.sorot!;
      tombol.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sorot === terkunci)));
      if (terkunci && !tenang.matches && kartu.dataset.tahap !== '3') { sesi++; kartu.dataset.tahap = '3'; void zoom(vb[2], 900, sesi); }
      sorot(terkunci);
    });
  }
}

// Saringan kategori UMKM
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
      if (kabar) kabar.textContent = `${n} produk`;
    };
    document.startViewTransition && !tenang.matches ? document.startViewTransition(ganti) : ganti();
  });
}

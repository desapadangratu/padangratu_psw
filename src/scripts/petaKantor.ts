// Peta kecil di halaman Kontak: petak gambar OpenStreetMap, garis batas desa, dan titik kantor desa.
import { BATAS, KANTOR, PETAK, ZOOM, kePiksel, kotakDesa, petakBoleh } from '../lib/petak';

for (const peta of document.querySelectorAll<HTMLElement>('[data-peta-kantor]')) {
  const petak = peta.querySelector<HTMLElement>('[data-petak]')!, titik = peta.querySelector<HTMLElement>('[data-titik]')!;
  const garis = peta.querySelector('[data-garis]')!, luar = peta.querySelector('[data-luar]')!;
  const tombol = [...peta.querySelectorAll<HTMLButtonElement>('[data-zoom]')];
  const ada = new Map<string, HTMLImageElement>();
  let z = ZOOM.awal, [px, py] = kePiksel(KANTOR, z); // titik tengah layar, dalam piksel dunia

  const gambar = () => {
    const l = peta.clientWidth, t = peta.clientHeight;
    if (!l || !t) return;
    // Bagian tengah layar tidak bisa digeser keluar dari wilayah desa
    const [a, b, c, d] = kotakDesa(z);
    px = Math.min(Math.max(px, a), c); py = Math.min(Math.max(py, b), d);
    const kiri = Math.round(px - l / 2), atas = Math.round(py - t / 2), perlu = new Set<string>();
    for (let x = Math.floor(kiri / PETAK); x * PETAK < kiri + l; x++) for (let y = Math.floor(atas / PETAK); y * PETAK < atas + t; y++) {
      if (!petakBoleh(z, x, y)) continue;
      const k = `${z}/${x}/${y}`; perlu.add(k);
      let g = ada.get(k);
      if (!g) {
        const baru = g = new Image(PETAK, PETAK); g.alt = ''; g.draggable = false; g.decoding = 'async';
        g.addEventListener('load', () => baru.classList.add('siap')); g.src = `/petak/${k}.png`;
        ada.set(k, g); petak.append(g);
      }
      g.style.transform = `translate(${x * PETAK - kiri}px, ${y * PETAK - atas}px)`;
    }
    for (const [k, g] of ada) if (!perlu.has(k)) { g.remove(); ada.delete(k); }
    const jalur = 'M' + BATAS.map((p) => { const [x, y] = kePiksel(p, z); return `${(x - kiri).toFixed(1)} ${(y - atas).toFixed(1)}`; }).join('L') + 'Z';
    garis.setAttribute('d', jalur); luar.setAttribute('d', `M0 0H${l}V${t}H0Z${jalur}`);
    const [tx, ty] = kePiksel(KANTOR, z);
    titik.style.transform = `translate(${tx - kiri}px, ${ty - atas}px)`;
    for (const x of tombol) x.disabled = x.dataset.zoom === '1' ? z >= ZOOM.maks : z <= ZOOM.min;
  };
  /** Zoom dengan titik layar (x, y) tetap di tempatnya. */
  const zoom = (arah: number, x = peta.clientWidth / 2, y = peta.clientHeight / 2) => {
    const n = Math.min(Math.max(z + arah, ZOOM.min), ZOOM.maks); if (n === z) return;
    const s = 2 ** (n - z), dx = x - peta.clientWidth / 2, dy = y - peta.clientHeight / 2;
    px = (px + dx) * s - dx; py = (py + dy) * s - dy; z = n; gambar();
  };
  const geser = (dx: number, dy: number) => { px -= dx; py -= dy; gambar(); };

  tombol.forEach((b) => b.addEventListener('click', () => zoom(Number(b.dataset.zoom))));
  peta.addEventListener('keydown', (e) => {
    const g = ({ ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] } as Record<string, number[]>)[e.key];
    if (g) { e.preventDefault(); geser(g[0], g[1]); } else if (e.key === '+' || e.key === '=') zoom(1); else if (e.key === '-') zoom(-1);
  });
  peta.addEventListener('dblclick', (e) => { if ((e.target as Element).closest('button, a')) return; const k = peta.getBoundingClientRect(); zoom(1, e.clientX - k.left, e.clientY - k.top); });
  // Tetikus: seret. Layar sentuh: satu jari tetap menggulir halaman, dua jari menggeser dan memperbesar peta.
  let akhir = [0, 0];
  peta.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button || (e.target as Element).closest('button, a')) return;
    akhir = [e.clientX, e.clientY]; peta.setPointerCapture(e.pointerId); peta.classList.add('seret');
  });
  peta.addEventListener('pointermove', (e) => { if (peta.classList.contains('seret')) { geser(e.clientX - akhir[0], e.clientY - akhir[1]); akhir = [e.clientX, e.clientY]; } });
  for (const h of ['pointerup', 'pointercancel']) peta.addEventListener(h, () => peta.classList.remove('seret'));
  let jari: { x: number; y: number; j: number } | null = null;
  const baca = (e: TouchEvent) => { const [a, b] = [e.touches[0], e.touches[1]], k = peta.getBoundingClientRect(); return { x: (a.clientX + b.clientX) / 2 - k.left, y: (a.clientY + b.clientY) / 2 - k.top, j: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }; };
  peta.addEventListener('touchstart', (e) => { jari = e.touches.length === 2 ? baca(e) : null; if (jari) e.preventDefault(); }, { passive: false });
  peta.addEventListener('touchmove', (e) => {
    if (!jari || e.touches.length !== 2) return;
    e.preventDefault();
    const n = baca(e); geser(n.x - jari.x, n.y - jari.y);
    const s = n.j / jari.j; if (s > 1.45 || s < 0.69) { zoom(s > 1 ? 1 : -1, n.x, n.y); jari = n; } else jari = { ...n, j: jari.j };
  }, { passive: false });
  peta.addEventListener('touchend', () => { jari = null; });

  // Gambar peta baru diminta saat petanya hampir terlihat
  let mulai = false;
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); mulai = true; peta.classList.add('hidup'); gambar(); } }, { rootMargin: '200px' }).observe(peta);
  new ResizeObserver(() => { if (mulai) gambar(); }).observe(peta);
}

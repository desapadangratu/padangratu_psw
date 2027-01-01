// Gambar untuk dibagikan: bingkai desa, foto, judul, dan cuplikan isi. Dibuat di perangkat pengunjung, tidak disimpan di server.
export interface IsiKartu { label: string; judul: string; harga: string; isi: string; foto: string; alamat: string }

const ambil = (src: string) => new Promise<HTMLImageElement>((ya, tidak) => {
  const g = new Image();
  g.onload = () => ya(g); g.onerror = () => tidak(new Error('foto')); g.src = src;
});

/** Memotong teks jadi baris-baris selebar `lebar`; sisanya diganti titik tiga. */
const baris = (c: CanvasRenderingContext2D, teks: string, lebar: number, batas: number) => {
  const hasil: string[] = [];
  let kini = '';
  for (let kata of teks.trim().split(/\s+/)) {
    while (c.measureText(kata).width > lebar) { // kata sangat panjang, misalnya alamat situs
      let n = kata.length; while (n > 1 && c.measureText(kata.slice(0, n)).width > lebar) n--;
      if (kini) hasil.push(kini);
      hasil.push(kata.slice(0, n)); kini = ''; kata = kata.slice(n);
    }
    const coba = kini ? `${kini} ${kata}` : kata;
    if (c.measureText(coba).width <= lebar) kini = coba; else { hasil.push(kini); kini = kata; }
  }
  if (kini) hasil.push(kini);
  if (hasil.length <= batas) return hasil;
  let akhir = hasil[batas - 1];
  while (akhir.includes(' ') && c.measureText(`${akhir}…`).width > lebar) akhir = akhir.slice(0, akhir.lastIndexOf(' '));
  return [...hasil.slice(0, batas - 1), `${akhir.replace(/[\s.,;:]+$/, '')}…`];
};

const penuhi = (c: CanvasRenderingContext2D, g: CanvasImageSource, gw: number, gh: number, x: number, y: number, w: number, h: number) => {
  const s = Math.max(w / gw, h / gh), pw = w / s, ph = h / s;
  c.drawImage(g, (gw - pw) / 2, (gh - ph) / 2, pw, ph, x, y, w, h);
};

const sudut = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
};

/** `tinggi` 1920 untuk Story, 1350 untuk kiriman biasa. Lebarnya selalu 1080. */
export const buatKartu = async (k: IsiKartu, tinggi: number): Promise<File> => {
  const huruf = getComputedStyle(document.body).fontFamily;
  const f = (tebal: number, px: number) => `${tebal} ${px}px ${huruf}`;
  const [foto, logo] = await Promise.all([ambil(k.foto), ambil('/logo-pesawaran.webp'), ...[400, 600, 700, 800].map((t) => document.fonts.load(f(t, 40)).catch(() => []))]) as [HTMLImageElement, HTMLImageElement];
  const kanvas = document.createElement('canvas');
  kanvas.width = 1080; kanvas.height = tinggi;
  const c = kanvas.getContext('2d')!;
  c.textBaseline = 'alphabetic';

  // Latar: foto yang sama, dikecilkan lalu dibesarkan supaya buram, ditutup hijau desa
  const kecil = document.createElement('canvas');
  kecil.width = 18; kecil.height = Math.round(18 * tinggi / 1080);
  penuhi(kecil.getContext('2d')!, foto, foto.naturalWidth, foto.naturalHeight, 0, 0, kecil.width, kecil.height);
  c.imageSmoothingQuality = 'high';
  c.drawImage(kecil, 0, 0, 1080, tinggi);
  c.fillStyle = 'rgba(18, 58, 40, .78)'; c.fillRect(0, 0, 1080, tinggi);

  // Ukur tulisan lebih dulu, sisanya untuk foto
  const x = 90, w = 900, tepi = 48, dalam = w - 2 * tepi, kepala = 148;
  c.font = f(800, 54); const judul = baris(c, k.judul, dalam, 4);
  c.font = f(400, 33); const isi = baris(c, k.isi, dalam, 3);
  const tulisan = 44 + 34 + judul.length * 66 + (k.harga ? 62 : 0) + (isi.length ? 16 + isi.length * 48 : 0) + 30 + 88;
  const tinggiFoto = Math.min(675, tinggi - 120 - kepala - tulisan);
  const h = kepala + tinggiFoto + tulisan;
  let y = Math.round((tinggi - h) / 2);

  c.save();
  c.shadowColor = 'rgba(0, 0, 0, .35)'; c.shadowBlur = 50; c.shadowOffsetY = 18;
  sudut(c, x, y, w, h, 40); c.fillStyle = '#fffdf9'; c.fill();
  c.restore();
  c.save(); sudut(c, x, y, w, h, 40); c.clip();

  // Kepala: logo dan nama desa. Latar logo putih, jadi dikalikan supaya menyatu.
  c.globalCompositeOperation = 'multiply'; c.drawImage(logo, x + tepi, y + 26, 68, 88); c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#212a24'; c.font = f(700, 38); c.fillText('Desa Padang Ratu', x + tepi + 90, y + 68);
  c.fillStyle = '#56605a'; c.font = f(400, 28); c.fillText('Gedong Tataan, Pesawaran', x + tepi + 90, y + 106);
  // Pita segitiga seperti di kepala situs
  c.fillStyle = '#123a28'; c.fillRect(x, y + kepala - 14, w, 14);
  c.fillStyle = '#f2b84b';
  for (let i = 0; i < w; i += 20) { c.beginPath(); c.moveTo(x + i, y + kepala - 2); c.lineTo(x + i + 10, y + kepala - 12); c.lineTo(x + i + 20, y + kepala - 2); c.fill(); }
  y += kepala;
  penuhi(c, foto, foto.naturalWidth, foto.naturalHeight, x, y, w, tinggiFoto);
  y += tinggiFoto + 44 + 24;

  const kiri = x + tepi;
  c.fillStyle = '#5a3825'; c.font = f(700, 28); c.fillText(baris(c, k.label, dalam, 1)[0] ?? '', kiri, y);
  c.fillStyle = '#212a24'; c.font = f(800, 54); for (const b of judul) { y += 66; c.fillText(b, kiri, y); }
  if (k.harga) { y += 62; c.fillStyle = '#1f5c3f'; c.font = f(700, 42); c.fillText(baris(c, k.harga, dalam, 1)[0], kiri, y); }
  if (isi.length) { y += 16; c.fillStyle = '#56605a'; c.font = f(400, 33); for (const b of isi) { y += 48; c.fillText(b, kiri, y); } }
  c.restore();

  // Alamat situs di bawah kartu
  const bawah = Math.round((tinggi + h) / 2) - 88;
  c.fillStyle = '#1f5c3f'; c.font = f(700, 31); c.fillText(k.alamat, kiri, bawah + 46);

  const blob = await new Promise<Blob | null>((ya) => kanvas.toBlob(ya, 'image/jpeg', 0.9));
  if (!blob) throw new Error('kartu');
  return new File([blob], 'desa-padang-ratu.jpg', { type: 'image/jpeg' });
};

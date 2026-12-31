// Peta kantor desa. Titiknya dari Google Maps (Kantor Desa Padang Ratu), batas desanya sama dengan peta di Beranda.
import batas from '../data/batas-desa.json';
export const KANTOR: [number, number] = [-5.4164335, 105.0586997]; // lintang, bujur
export const BATAS = batas as [number, number][];
export const ZOOM = { awal: 15, min: 13, maks: 18 };
export const PETAK = 256;
/** Lintang dan bujur menjadi piksel peta dunia pada tingkat zoom z (Web Mercator). */
export const kePiksel = ([la, lo]: readonly [number, number] | number[], z: number): [number, number] => {
  const u = PETAK * 2 ** z, s = Math.sin((la * Math.PI) / 180);
  return [((lo + 180) / 360) * u, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * u];
};
export const kotakDesa = (z: number) => {
  const p = BATAS.map((b) => kePiksel(b, z)), x = p.map((q) => q[0]), y = p.map((q) => q[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
/** Hanya petak di sekitar desa yang dilayani, supaya alamat ini tidak dipakai orang untuk hal lain. */
export const petakBoleh = (z: number, x: number, y: number) => {
  if (z < ZOOM.min || z > ZOOM.maks) return false;
  const [a, b, c, d] = kotakDesa(z).map((v) => Math.floor(v / PETAK));
  return x >= a - 4 && x <= c + 4 && y >= b - 4 && y <= d + 4;
};

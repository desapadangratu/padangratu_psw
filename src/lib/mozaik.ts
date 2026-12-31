export type Ubin = 'lebar' | 'tinggi' | 'besar' | 'panjang' | 'biasa';
/** Bentuk tiap ubin galeri. Tiap enam ubin mengisi dua baris penuh, sisanya disusun supaya tidak ada lubang. */
export function bentukUbin(n: number): Ubin[] {
  const A: Ubin[] = ['lebar', 'tinggi', 'biasa', 'biasa', 'biasa', 'biasa'], B: Ubin[] = ['biasa', 'tinggi', 'lebar', 'biasa', 'biasa', 'biasa'];
  const SISA: Ubin[][] = [[], n === 1 ? ['besar'] : ['panjang'], ['lebar', 'lebar'], ['lebar', 'biasa', 'biasa'], ['biasa', 'biasa', 'biasa', 'biasa'], ['lebar', 'tinggi', 'biasa', 'lebar', 'biasa']];
  const hasil: Ubin[] = [];
  for (let i = 0; i < Math.floor(n / 6); i++) hasil.push(...(i % 2 ? B : A));
  return [...hasil, ...SISA[n % 6]];
}

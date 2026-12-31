import { createClient } from '@supabase/supabase-js';

export const wadah = document.getElementById('kelola')!;
const { url = '', kunci = '', turnstile = '', siap } = wadah.dataset;
export const kunciTurnstile = turnstile;
export const sudahDiatur = siap === 'ya';

// Sesi disimpan di sessionStorage: menutup tab berarti keluar.
export const sb = createClient(url || 'https://belum.diatur', kunci || 'belum', {
  auth: { storage: sessionStorage, storageKey: 'kelola-desa', persistSession: true, autoRefreshToken: sudahDiatur, detectSessionInUrl: false },
});

type Anak = Node | string | number | false | null | undefined;
/** Pembuat elemen. Teks selalu masuk sebagai teks, tidak pernah sebagai HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, atribut: Record<string, any> = {}, ...anak: (Anak | Anak[])[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atribut)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list' && k !== 'form') (e as any)[k] = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...anak.flat().filter((x): x is Node | string | number => x !== false && x !== null && x !== undefined).map((x) => (typeof x === 'number' ? String(x) : x)));
  return e;
}
export const tampil = (...isi: Node[]) => { wadah.replaceChildren(...isi); scrollTo(0, 0); };

let waktuKabar = 0;
export function kabar(teks: string, salah = false) {
  document.querySelector('.kabar')?.remove();
  const k = el('div', { className: 'kabar' + (salah ? ' salah' : ''), role: salah ? 'alert' : 'status' }, el('span', {}, teks), el('button', { type: 'button', onclick: () => k.remove() }, 'Tutup'));
  document.body.append(k);
  clearTimeout(waktuKabar);
  if (!salah) waktuKabar = window.setTimeout(() => k.remove(), 5000);
}
export function pesan(e: any): string {
  const t = String(e?.message ?? e ?? '');
  if (/failed to fetch|network|load failed|fetch failed/i.test(t)) return 'Tidak ada sambungan. Cek internet, lalu coba lagi.';
  if (/invalid login/i.test(t)) return 'Email atau kata sandi salah.';
  if (/captcha/i.test(t)) return 'Pemeriksaan keamanan gagal. Muat ulang halaman, lalu coba lagi.';
  if (/rate limit|too many/i.test(t)) return 'Terlalu banyak percobaan. Tunggu beberapa menit.';
  if (/totp|invalid.*code|mfa.*verif/i.test(t)) return 'Kodenya salah atau sudah kedaluwarsa. Pakai kode yang terbaru.';
  if (/row-level security|permission denied|jwt/i.test(t)) return 'Sesi sudah berakhir. Masuk lagi.';
  if (/should be different|same.*password/i.test(t)) return 'Kata sandi baru harus berbeda dari yang lama.';
  if (/password/i.test(t)) return 'Kata sandi belum memenuhi syarat. Pakai minimal 12 karakter.';
  return t || 'Ada yang tidak beres. Coba lagi.';
}
/** Kotak konfirmasi. Hasilnya true kalau disetujui. */
export const yakin = (judul: string, teks: string, tombol: string, bahaya = false) => new Promise<boolean>((jawab) => {
  const d = el('dialog', { className: 'dialog' }, el('h2', {}, judul), el('p', {}, teks),
    el('div', { className: 'aksi' }, el('button', { type: 'button', className: 'tombol' + (bahaya ? ' bahaya' : ''), onclick: () => d.close('ya') }, tombol), el('button', { type: 'button', className: 'tombol garis', autofocus: true, onclick: () => d.close('') }, 'Batal')));
  d.addEventListener('close', () => { jawab(d.returnValue === 'ya'); d.remove(); });
  document.body.append(d);
  d.showModal();
});
/** Menjalankan pekerjaan sambil mengunci tombol supaya tidak terklik dua kali. */
export async function kerjakan<T>(teks: string, f: () => Promise<T>): Promise<T | undefined> {
  if (document.body.classList.contains('sibuk')) return;
  document.body.classList.add('sibuk');
  const tanda = el('div', { className: 'kabar', role: 'status' }, teks);
  document.querySelector('.kabar')?.remove();
  document.body.append(tanda);
  try { return await f(); } catch (e) { kabar(pesan(e), true); return undefined; } finally { tanda.remove(); document.body.classList.remove('sibuk'); }
}
export const lempar = <T>({ data, error }: { data: T; error: any }): T => { if (error) throw error; return data; };

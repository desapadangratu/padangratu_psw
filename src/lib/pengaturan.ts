import { env } from 'cloudflare:workers';

const baca = (k: string) => String(env[k] ?? '').trim();

/** Kunci rahasia tidak boleh sampai ke situs. Kalau salah tempel, situs menolak memakainya. */
const rahasia = (k: string) => {
  if (k.startsWith('sb_secret_')) return true;
  try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch { return false; }
};
const kunci = baca('SUPABASE_KUNCI');
if (rahasia(kunci)) console.error('SUPABASE_KUNCI berisi kunci RAHASIA. Ganti dengan kunci sb_publishable_ dan buat ulang kunci rahasianya di Supabase.');

export const pengaturan = {
  url: /^https?:\/\/[^/]+$/.test(baca('SUPABASE_URL')) ? baca('SUPABASE_URL') : '',
  kunci: rahasia(kunci) ? '' : kunci,
  turnstile: baca('TURNSTILE_KUNCI_SITUS'),
  alamat: /^https?:\/\/[^/]+$/.test(baca('SITUS_ALAMAT')) ? baca('SITUS_ALAMAT') : 'https://padangratu-psw.desa.id',
  resmi: baca('SITUS_RESMI') === 'ya',
};
export const siap = !!(pengaturan.url && pengaturan.kunci);

/** Judul permintaan ke Supabase. Kunci lama berbentuk JWT juga dikirim sebagai Authorization. */
export const kepala = (token?: string): Record<string, string> => ({
  apikey: pengaturan.kunci,
  ...(token ? { Authorization: `Bearer ${token}` } : pengaturan.kunci.startsWith('eyJ') ? { Authorization: `Bearer ${pengaturan.kunci}` } : {}),
});

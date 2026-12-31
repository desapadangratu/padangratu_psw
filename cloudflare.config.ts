import { bindings, defineConfig, triggers } from 'cf/config';
import * as entrypoint from './src/worker.ts' with { type: 'cf-worker' };

// =====================================================================
// PENGATURAN SITUS. Isi bagian ini, lalu commit.
// Keempat nilai Supabase dan Turnstile di bawah memang boleh dilihat umum.
// JANGAN PERNAH menaruh "service_role" atau "sb_secret_..." di sini.
// =====================================================================
const pengaturan = {
  // Supabase > Project Settings > Data API dan API Keys
  SUPABASE_URL: 'https://djyqampgeianmqloyqzq.supabase.co',
  SUPABASE_KUNCI: 'sb_publishable_ySqduztXILz_dkiCkrkARw_i8PAPDeq', // yang diawali sb_publishable_ (atau kunci "anon")
  // Cloudflare > Turnstile > Site Key (bukan Secret Key)
  TURNSTILE_KUNCI_SITUS: '',
  // Alamat situs saat ini, tanpa garis miring di akhir
  SITUS_ALAMAT: 'https://padangratu-psw.desa.id',
  // Ubah jadi 'ya' setelah desa menyetujui isinya. Selain itu Google tidak mengindeks.
  SITUS_RESMI: '',
};

export default defineConfig({
  worker: {
    name: 'padangratu-psw',
    entrypoint,
    compatibilityDate: '2026-12-01',
    assets: { htmlHandling: 'none', notFoundHandling: 'none' },
    env: Object.fromEntries(Object.entries(pengaturan).map(([k, v]) => [k, bindings.text(v)])),
    // Membaca database dua kali sehari supaya Supabase gratis tidak dijeda (jam 06.17 dan 18.17 WIB)
    triggers: [triggers.scheduled({ schedule: '17 11,23 * * *' })],
    observability: { enabled: true },
  },
});

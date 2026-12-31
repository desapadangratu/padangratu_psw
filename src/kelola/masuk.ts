import { el, kabar, kerjakan, kunciTurnstile, lempar, pesan, sb, tampil } from './dasar';

declare global { interface Window { turnstile?: { render(e: HTMLElement, o: object): string; reset(id: string): void; remove(id: string): void } } }

const muatTurnstile = () => new Promise<void>((ok, no) => {
  if (window.turnstile) return ok();
  const s = el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true, onload: () => ok(), onerror: () => no(new Error('captcha')) });
  document.head.append(s);
});
const bingkai = (judul: string, ...isi: Node[]) => tampil(el('div', { className: 'masuk' }, el('img', { src: '/logo-pesawaran.webp', alt: '', width: 44, height: 57 }), el('h1', {}, judul), ...isi));
export const kolom = (label: string, atribut: Record<string, any>, bantuan?: string) => {
  const i = el('input', { id: 'm-' + atribut.name, required: true, ...atribut });
  return { i, wadah: el('div', { className: 'bidang' }, el('label', { htmlFor: i.id }, label), i, bantuan && el('small', {}, bantuan)) };
};

export function halamanMasuk(selesai: () => void, catatan = '') {
  let token = '', id = '';
  const email = kolom('Email', { name: 'email', type: 'email', autocomplete: 'username' });
  const sandi = kolom('Kata sandi', { name: 'sandi', type: 'password', autocomplete: 'current-password' });
  const kotak = el('div', { className: 'captcha' });
  bingkai('Kelola situs desa', ...(catatan ? [el('p', { className: 'catatan', role: 'status' }, catatan)] : []),
    el('form', { onsubmit: (e: Event) => {
      e.preventDefault();
      void kerjakan('Memeriksa…', async () => {
        if (kunciTurnstile && !token) throw new Error('Tunggu pemeriksaan keamanan selesai, lalu klik Masuk lagi.');
        const { error } = await sb.auth.signInWithPassword({ email: email.i.value.trim(), password: sandi.i.value, options: { captchaToken: token || undefined } });
        token = ''; if (id) window.turnstile?.reset(id);
        if (error) { sandi.i.value = ''; throw error; }
        selesai();
      });
    } }, email.wadah, sandi.wadah, kotak, el('button', { className: 'tombol' }, 'Masuk')),
    el('p', { className: 'kecil' }, 'Lupa kata sandi atau HP hilang? Hubungi pemegang akun Supabase desa. Pemulihan tidak lewat email.'));
  if (kunciTurnstile) muatTurnstile().then(() => { id = window.turnstile!.render(kotak, { sitekey: kunciTurnstile, language: 'id', callback: (t: string) => { token = t; }, 'expired-callback': () => { token = ''; } }); }).catch((e) => kabar(pesan(e), true));
}

const kolomKode = () => kolom('Kode 6 angka dari aplikasi authenticator', { name: 'kode', inputMode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxLength: 6, autofocus: true });

export async function halamanKode(selesai: () => void, keluar: () => void) {
  const { totp } = lempar(await sb.auth.mfa.listFactors())!;
  const kode = kolomKode();
  bingkai('Masukkan kode', el('form', { onsubmit: (e: Event) => {
    e.preventDefault();
    void kerjakan('Memeriksa…', async () => {
      let galat: any; // admin boleh punya lebih dari satu authenticator
      for (const f of totp) { const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: kode.i.value.trim() }); if (!error) return selesai(); galat = error; }
      kode.i.value = ''; kode.i.focus(); throw galat;
    });
  } }, kode.wadah, el('button', { className: 'tombol' }, 'Lanjut')), el('button', { type: 'button', className: 'tautan', onclick: keluar }, 'Pakai akun lain'));
}

/** Memasang authenticator. Dipakai saat pertama masuk dan untuk authenticator cadangan. */
export async function formAuthenticator(nama: string, selesai: () => void) {
  const { all } = lempar(await sb.auth.mfa.listFactors())!;
  for (const f of all) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });
  const d = lempar(await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `${nama} ${new Date().toISOString().slice(0, 16)}`, issuer: 'Situs Desa Padang Ratu' }))!;
  const kode = kolomKode();
  return el('form', { onsubmit: (e: Event) => {
    e.preventDefault();
    void kerjakan('Memeriksa…', async () => { const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: d.id, code: kode.i.value.trim() }); if (error) { kode.i.value = ''; throw error; } selesai(); });
  } },
  el('ol', { className: 'langkah' }, el('li', {}, 'Pasang aplikasi Google Authenticator atau Microsoft Authenticator di HP.'), el('li', {}, 'Di aplikasi itu, pilih tambah akun, lalu pindai gambar ini.')),
  el('img', { className: 'qr', src: d.totp.qr_code, alt: 'Kode QR untuk aplikasi authenticator', width: 200, height: 200 }),
  el('details', {}, el('summary', {}, 'Membuka halaman ini di HP yang sama?'), el('p', {}, 'Pilih "Masukkan kunci penyiapan" di aplikasi, lalu ketik kunci ini:'), el('code', {}, d.totp.secret)),
  kode.wadah, el('button', { className: 'tombol' }, 'Pasang'));
}
export async function halamanPasang(selesai: () => void, keluar: () => void) {
  bingkai('Amankan akunmu', el('p', {}, 'Setiap masuk, kamu perlu kode dari HP. Jadi kata sandi yang bocor saja tidak cukup untuk mengubah situs.'), await formAuthenticator('HP utama', selesai), el('button', { type: 'button', className: 'tautan', onclick: keluar }, 'Pakai akun lain'));
}

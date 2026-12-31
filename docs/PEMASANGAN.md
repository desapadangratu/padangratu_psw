# Panduan pemasangan dan perawatan

Untuk orang yang memasang situs atau memegang akun Supabase, Cloudflare, dan GitHub desa. Cara mengisi situs sehari-hari ada di [`PANDUAN-ADMIN.md`](../PANDUAN-ADMIN.md).

Pakai akun milik DESA (satu email desa) untuk Supabase, Cloudflare, dan GitHub. Nyalakan verifikasi 2 langkah di ketiganya, karena pemegang akun ini bisa mengubah segalanya.

## 1. Supabase

1. Buat proyek di supabase.com. Region: Southeast Asia (Singapore). Simpan kata sandi database di tempat aman.
2. SQL Editor: jalankan `supabase/1-skema.sql`, lalu `supabase/2-isi-awal.sql`. Kalau situs mau terlihat terisi selama percobaan, jalankan juga `supabase/5-isi-contoh.sql` (3 berita, 3 produk, 2 album, dan 2 jadwal contoh) dan `supabase/7-galeri-percobaan.sql` (5 album percobaan).
3. Authentication > Sign In / Providers: matikan "Allow new users to sign up". Biarkan Email menyala.
4. Authentication > Multi-Factor: pastikan TOTP (authenticator app) boleh didaftarkan dan diverifikasi.
5. Authentication > Users > Add user: isi email dan kata sandi admin (minimal 12 karakter), centang Auto Confirm User. Satu orang satu akun.
6. Buka `supabase/3-tambah-admin.sql`, ganti nama dan emailnya, lalu jalankan di SQL Editor. Tanpa langkah ini akun tidak bisa mengubah apa pun.
7. Catat Project URL dan Publishable key (`sb_publishable_...`) dari Project Settings.

Nama menu Supabase bisa sedikit berbeda, karena tampilannya sering diperbarui.

## 2. Turnstile (CAPTCHA)

1. Cloudflare > Turnstile > Add widget. Isi hostname situs, misalnya `padangratu-psw.namaakun.workers.dev`, dan `localhost` kalau ingin mencoba di komputer.
2. Site Key dipakai di langkah 3.
3. Secret Key ditempel HANYA di Supabase: Authentication > Attack Protection > Enable CAPTCHA protection > Turnstile.

## 3. Isi pengaturan

Buka `cloudflare.config.ts` dan isi bagian `pengaturan`: `SUPABASE_URL`, `SUPABASE_KUNCI` (publishable), `TURNSTILE_KUNCI_SITUS`, dan `SITUS_ALAMAT`. Nilai-nilai ini memang boleh dilihat umum.

Kunci `service_role` atau `sb_secret_...` tidak dipakai situs ini. Jangan ditaruh di kode, GitHub, atau dikirim di chat. Situs menolak berjalan kalau kunci itu tertempel.

## 4. Cloudflare

1. Commit dan push ke GitHub.
2. Workers & Pages > Create > hubungkan repositori. Nama Worker: `padangratu-psw`. Build command `npm run build`, deploy command `npx cf deploy`.
3. Setelah alamat `workers.dev` muncul, cocokkan dengan `SITUS_ALAMAT` dan hostname Turnstile. Kalau berbeda, perbaiki lalu push lagi.

## 5. Periksa sebelum dibagikan

- Buka `/kelola-desa/`, masuk, pindai kode QR. Ulangi untuk admin kedua.
- Tayangkan satu berita, lihat di Beranda, lalu turunkan.
- Di Supabase, buka Advisors > Security dan pastikan tidak ada peringatan RLS.
- Unduh satu cadangan.

Setelah semua contoh diganti atau dihapus dan desa menyetujui isinya, ubah `SITUS_RESMI` menjadi `'ya'`. Setelah itu Google boleh mengindeks. Contoh yang belum diedit bisa dihapus sekaligus dengan `supabase/6-hapus-contoh.sql`.

## Cadangan

Paket gratis Supabase tidak menyediakan cadangan otomatis yang bisa diunduh, jadi lakukan sendiri:

- Sebulan sekali: `/kelola-desa/` > Akun dan cadangan > Unduh cadangan. Hasilnya satu ZIP berisi semua isi dan foto. Simpan di komputer kantor dan flashdisk. ZIP ini memuat draf, jangan dibagikan.
- Memulihkan: menu yang sama > Pulihkan dari cadangan. Bisa juga ke proyek Supabase baru, setelah langkah 1 di atas selesai.
- Akun admin tidak ikut dicadangkan. Di proyek baru, akun dibuat lagi.

## Supaya Supabase tidak dijeda

Proyek gratis bisa dijeda kalau sepi selama 7 hari. Cloudflare membaca database dua kali sehari (06.17 dan 18.17 WIB), diatur di `cloudflare.config.ts` bagian `triggers`. Catatannya ada di Worker > Logs, dengan tulisan "Database menjawab."

Ini memperkecil risiko, bukan jaminan. Kalau tetap dijeda, pengunjung melihat halaman "Situs sedang ada gangguan". Buka dasbor Supabase lalu klik Restore/Resume. Data tidak hilang selama dipulihkan sebelum batas waktu yang tertulis di dasbor.

## Lupa kata sandi, HP hilang, admin berhenti

Tidak lewat email. Pemegang akun Supabase desa menjalankan bagian yang sesuai di `supabase/4-pulihkan-akun.sql`. Pastikan lewat telepon atau tatap muka bahwa yang meminta memang admin.

## Menguji aturan keamanan

Buat proyek Supabase KHUSUS UJI tanpa CAPTCHA, jalankan `1-skema.sql`, lalu:

```
UJI_URL=https://xxx.supabase.co UJI_KUNCI=sb_publishable_... UJI_SERVICE=... node uji/uji-keamanan.mjs
```

Di Windows jalankan lewat Git Bash. Jangan pernah menjalankannya ke proyek asli, karena skrip ini membuat akun dan isi percobaan.

## Domain .desa.id

Diajukan lewat domain.go.id oleh pemerintah kabupaten, dengan surat kuasa dari kepala desa. Siapkan surat permohonan, dasar hukum pembentukan desa, surat penunjukan pejabat nama domain, kartu pegawai, dan surat kuasa. Standar pelayanan 2025 menyebut tahun pertama gratis. Pastikan lagi syarat terbarunya ke Diskominfo Pesawaran.

Setelah aktif: tambahkan domainnya di Cloudflare (Worker > Settings > Domains & Routes), tambahkan juga di daftar hostname Turnstile, lalu ubah `SITUS_ALAMAT` di `cloudflare.config.ts`.

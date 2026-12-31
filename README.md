# Situs Desa Padang Ratu

```
Admin (HP) > /kelola-desa > Supabase (data, login, foto) > halaman dibuat saat dibuka (Cloudflare) > warga
```

Perubahan yang ditayangkan terlihat paling lama 30 detik kemudian. Tidak perlu membangun ulang situs.
Cara memakai halaman admin ada di `PANDUAN-ADMIN.md`.

## Menjalankan di komputer

Perlu Node.js 22.12 atau lebih baru. Buka terminal di folder ini:

```
npm install
npm run dev
```

Buka http://localhost:4321. Selama Supabase belum diisi, tampil isi awal dari `src/data/isi-awal.json` dan halaman admin belum bisa dipakai.

## Memasang

Pakai akun milik DESA (satu email desa) untuk Supabase, Cloudflare, dan GitHub. Nyalakan verifikasi 2 langkah di ketiganya, karena pemegang akun ini bisa mengubah segalanya.

### 1. Supabase

1. Buat proyek di supabase.com. Region: Southeast Asia (Singapore). Simpan kata sandi database di tempat aman.
2. SQL Editor: jalankan `supabase/1-skema.sql`, lalu `supabase/2-isi-awal.sql`. Kalau situs mau terlihat terisi selama percobaan, jalankan juga `supabase/5-isi-contoh.sql` (3 berita, 3 produk, 2 album, dan 2 jadwal contoh).
3. Authentication > Sign In / Providers: matikan "Allow new users to sign up". Biarkan Email menyala.
4. Authentication > Multi-Factor: pastikan TOTP (authenticator app) boleh didaftarkan dan diverifikasi.
5. Authentication > Users > Add user: isi email dan kata sandi admin (minimal 12 karakter), centang Auto Confirm User. Satu orang satu akun.
6. Buka `supabase/3-tambah-admin.sql`, ganti nama dan emailnya, lalu jalankan di SQL Editor. Tanpa langkah ini akun tidak bisa mengubah apa pun.
7. Catat Project URL dan Publishable key (`sb_publishable_...`) dari Project Settings.

Nama menu Supabase bisa sedikit berbeda, karena tampilannya sering diperbarui.

### 2. Turnstile (CAPTCHA)

1. Cloudflare > Turnstile > Add widget. Isi hostname situs, misalnya `padangratu-psw.namaakun.workers.dev`, dan `localhost` kalau ingin mencoba di komputer.
2. Site Key dipakai di langkah 3.
3. Secret Key ditempel HANYA di Supabase: Authentication > Attack Protection > Enable CAPTCHA protection > Turnstile.

### 3. Isi pengaturan

Buka `cloudflare.config.ts` dan isi bagian `pengaturan`: `SUPABASE_URL`, `SUPABASE_KUNCI` (publishable), `TURNSTILE_KUNCI_SITUS`, dan `SITUS_ALAMAT`. Nilai-nilai ini memang boleh dilihat umum.

Kunci `service_role` atau `sb_secret_...` tidak dipakai situs ini. Jangan ditaruh di kode, GitHub, atau dikirim di chat. Situs menolak berjalan kalau kunci itu tertempel.

### 4. Cloudflare

1. Commit dan push ke GitHub.
2. Workers & Pages > Create > hubungkan repositori. Nama Worker: `padangratu-psw`. Build command `npm run build`, deploy command `npx cf deploy`.
3. Setelah alamat `workers.dev` muncul, cocokkan dengan `SITUS_ALAMAT` dan hostname Turnstile. Kalau berbeda, perbaiki lalu push lagi.

### 5. Periksa sebelum dibagikan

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

## Aturan keamanan

| Siapa | Bisa apa |
|---|---|
| Pengunjung | Membaca isi yang sedang tayang dan fotonya |
| Akun yang masuk tanpa kode authenticator | Sama dengan pengunjung |
| Akun lain yang tidak terdaftar di `admins` | Sama dengan pengunjung |
| Admin terdaftar + kode authenticator (aal2) | Mengubah, menayangkan, menurunkan, menghapus |

Aturan ini dijaga di database (RLS), bukan hanya di tampilan. Sesi admin berakhir setelah 15 menit diam, paling lama 8 jam.

Menguji ulang: buat proyek Supabase KHUSUS UJI tanpa CAPTCHA, jalankan `1-skema.sql`, lalu:

```
UJI_URL=https://xxx.supabase.co UJI_KUNCI=sb_publishable_... UJI_SERVICE=... node uji/uji-keamanan.mjs
```

Di Windows jalankan lewat Git Bash. Jangan pernah menjalankannya ke proyek asli, karena skrip ini membuat akun dan isi percobaan.

## Berkas yang sering diubah

| Berkas | Isi |
|---|---|
| `cloudflare.config.ts` | Alamat Supabase, Turnstile, alamat situs, status resmi, jadwal ping |
| `src/tampilan/` | Isi setiap halaman publik |
| `src/kelola/` | Halaman admin |
| `src/scripts/peta.ts` | Durasi animasi peta |
| `src/styles/global.css` | Warna (bagian `:root`) |

## Domain .desa.id

Diajukan lewat domain.go.id oleh pemerintah kabupaten, dengan surat kuasa dari kepala desa. Siapkan surat permohonan, dasar hukum pembentukan desa, surat penunjukan pejabat nama domain, kartu pegawai, dan surat kuasa. Standar pelayanan 2025 menyebut tahun pertama gratis. Pastikan lagi syarat terbarunya ke Diskominfo Pesawaran.

Setelah aktif: tambahkan domainnya di Cloudflare (Worker > Settings > Domains & Routes), tambahkan juga di daftar hostname Turnstile, lalu ubah `SITUS_ALAMAT` di `cloudflare.config.ts`.

## Sumber

- Data desa: Profil Desa Padang Ratu, 10 Agustus 2026.
- Denah dusun: Peta Desa 2024, digambar ulang di Figma.
- Batas kabupaten, kecamatan, dan desa: github.com/cahyadsn/wilayah_boundaries (MIT, Copyright (c) 2024 Cahya DSN), bentuknya disederhanakan.
- Peta kantor desa di halaman Kontak: © OpenStreetMap contributors (ODbL). Titik kantornya ada di `src/lib/petak.ts`.
- Logo WhatsApp: Simple Icons (CC0).
- Huruf judul di kartu kantor desa: Cormorant Garamond (SIL Open Font License 1.1).
- Foto Unsplash (unsplash.com/photos/ID): sawah `4_0G_pobG8M`, padi `VsNWi5gNIbE`, kakao `sFCOat9rphk`, kakao-pohon `jF3zJ1EFuNM`, biji-kakao `SCbq6uKCyMY`, kopi `fF9LOC5sMOQ`, kopi-jemur `i9Hgm8Cf-20`, sangrai `YC6RVdoTtIk`.

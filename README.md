# Situs Desa Padang Ratu

Situs statis (Astro) tanpa login dan tanpa database. Isi berita dan UMKM diambil dari Google Sheets desa saat situs dibangun.

```
Admin > Halaman Posting (Google) > Sheets + Drive > situs dibangun ulang (Cloudflare) > warga
```

## Menjalankan di komputer

Perlu Node.js 22.12 atau lebih baru. Buka terminal di folder ini:

```
npm install
npm run dev
```

Buka http://localhost:4321. Di mode ini tampil berita dan produk contoh. Hasil `npm run build` tidak memuat contoh.

## Berkas yang sering diubah

| Berkas | Isi |
|---|---|
| `src/data/desa.json` | Penduduk, dusun, perangkat, batas, daftar kepala desa |
| `src/components/Slide.astro` | Tiga slide tetap di Beranda |
| `src/pages/index.astro` | Tulisan potensi desa |
| `src/assets/foto/` | Foto suasana. Ganti dengan foto asli desa memakai nama berkas yang sama |
| `src/styles/global.css` | Warna (bagian `:root`) |

## Memasang Halaman Posting (sekali, dengan akun Google DESA)

1. Buat akun Google khusus desa dan nyalakan verifikasi 2 langkah.
2. Buka script.google.com, buat proyek baru. Di Project Settings, centang tampilan `appsscript.json`.
3. Salin isi `admin-google/Kode.gs`, `Halaman.html`, dan `appsscript.json` ke proyek itu dengan nama yang sama.
4. Pilih fungsi `siapkan`, klik Run, lalu beri izin. Sheet dan folder foto dibuat otomatis. Tautannya muncul di log.
5. Deploy dua kali lewat Deploy > New deployment > Web app:

| Untuk | Execute as | Who has access |
|---|---|---|
| Halaman Posting (dipakai admin) | User accessing the web app | Anyone with Google account |
| Pintu data (dipakai Cloudflare) | Me | Anyone |

6. Di Project Settings > Script properties, isi `SITUS` dengan alamat situs dan `HOOK` dengan alamat deploy hook dari langkah Cloudflare. Catat nilai `KUNCI`.

Jangan tertukar: tautan pertama untuk admin, tautan kedua untuk `KONTEN_URL`. Setelah mengubah kode, perbarui kedua deployment lewat Manage deployments.

Google menampilkan peringatan "belum diverifikasi" saat admin pertama kali masuk, karena aplikasinya buatan sendiri.

## Memasang di Cloudflare

1. Unggah folder ini ke repositori GitHub milik akun desa. Boleh privat.
2. Di Cloudflare: Workers & Pages > Create > hubungkan repositori. Build command `npm run build`, deploy command `npx wrangler deploy`.
3. Settings > Builds > Variables and secrets: isi `KONTEN_URL` dan `KONTEN_KUNCI` (sebagai secret).
4. Settings > Builds > Deploy Hooks: buat satu, lalu salin alamatnya ke `HOOK` di langkah Google.
5. Setelah desa menyetujui isinya dan domain aktif, isi `PUBLIC_SITUS_RESMI` dengan `ya`. Pita "Pratinjau" hilang dan Google boleh mengindeks.

`KUNCI` dan `HOOK` adalah rahasia. Jangan ditulis di kode, GitHub, atau grup WhatsApp. Kalau bocor, ganti `KUNCI` di Script properties dan Cloudflare, lalu buat deploy hook baru.

## Domain .desa.id

Diajukan lewat domain.go.id oleh pemerintah kabupaten, dengan surat kuasa dari kepala desa. Siapkan surat permohonan, dasar hukum pembentukan desa, surat penunjukan pejabat nama domain, kartu pegawai, dan surat kuasa. Standar pelayanan 2025 menyebut tahun pertama gratis. Pastikan lagi syarat terbarunya ke Diskominfo Pesawaran.

Kalau nama domainnya bukan `padangratu-psw.desa.id`, ubah `site` di `astro.config.mjs`.

## Sumber

- Data desa: Profil Desa Padang Ratu, 10 Agustus 2026.
- Denah dusun: Peta Desa 2024, digambar ulang di Figma.
- Batas kabupaten, kecamatan, dan desa: github.com/cahyadsn/wilayah_boundaries (MIT, Copyright (c) 2024 Cahya DSN), bentuknya disederhanakan.
- Foto Unsplash (unsplash.com/photos/ID): sawah `4_0G_pobG8M`, padi `VsNWi5gNIbE`, kakao `sFCOat9rphk`, kakao-pohon `jF3zJ1EFuNM`, biji-kakao `SCbq6uKCyMY`, kopi `fF9LOC5sMOQ`, kopi-jemur `i9Hgm8Cf-20`, sangrai `YC6RVdoTtIk`.

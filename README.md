# Website Desa Padang Ratu

**Situs profil Desa Padang Ratu, Kecamatan Gedong Tataan, Kabupaten Pesawaran, Lampung**

KKN Reguler Universitas Lampung 2027

**Alamat situs:** https://padangratu.web.id

Warga bisa membaca kabar, jadwal kegiatan, profil desa, potensi, dan produk UMKM. Admin desa mengisi semuanya dari HP lewat halaman `/kelola-desa/`, tanpa menyentuh kode.

![Beranda situs Desa Padang Ratu](docs/screenshots/01_beranda.jpg)

---

## Daftar Isi

1. [Fitur](#fitur)
2. [Teknologi](#teknologi)
3. [Cara Kerja](#cara-kerja)
4. [Database](#database)
5. [Keamanan](#keamanan)
6. [Struktur Folder](#struktur-folder)
7. [Menjalankan di Komputer](#menjalankan-di-komputer)
8. [Memasang ke Internet](#memasang-ke-internet)
9. [Panduan Admin](#panduan-admin)
10. [Screenshot](#screenshot)
11. [Pengaturan](#pengaturan)
12. [Sumber Data dan Foto](#sumber-data-dan-foto)

---

## Fitur

### Pengunjung
- Beranda dengan slide, ringkasan profil, potensi desa, dan peta bertahap dari kabupaten sampai empat dusun
- Profil desa: sejarah, wilayah, fasilitas, dan penduduk
- Pemerintah desa: perangkat, kepala dusun, BPD, dan kepala desa dari masa ke masa
- Kegiatan: berita dan jadwal mendatang. Jadwal yang sudah lewat hilang sendiri
- UMKM: katalog produk dengan saringan kategori dan nomor WhatsApp penjual
- Galeri: album foto bersusun mozaik dengan saringan kategori
- Kontak: alamat, jam pelayanan, dan peta kantor desa

### Admin
- Masuk dengan email, kata sandi, dan kode 6 angka dari aplikasi authenticator
- Tulis, simpan sebagai draf, pratinjau, tayangkan, turunkan, dan hapus
- Tanggal kegiatan bisa "hari ini" atau tanggal yang sudah lewat
- Foto dikecilkan dan data lokasinya dibuang otomatis sebelum diunggah
- Unduh dan pulihkan cadangan dalam satu berkas ZIP

### Umum
- Tampilan menyesuaikan HP dan laptop
- Peta situs (`sitemap.xml`) dibuat otomatis. Google baru diizinkan mengindeks setelah `SITUS_RESMI` diisi `'ya'`

---

## Teknologi

| Bagian | Teknologi |
|--------|-----------|
| Halaman | Astro 7, dibuat di server saat dibuka (SSR) |
| Hosting | Cloudflare Workers |
| Database, login, foto | Supabase (PostgreSQL, Auth, Storage) |
| Tampilan | CSS dan TypeScript biasa, tanpa framework |
| Huruf | Plus Jakarta Sans, Cormorant Garamond (disimpan di situs sendiri) |
| CAPTCHA | Cloudflare Turnstile |

Situs ini dirancang untuk paket gratis Cloudflare dan Supabase.

---

## Cara Kerja

```mermaid
flowchart LR
  A["Admin desa (HP)"] -->|"/kelola-desa"| S[("Supabase<br/>data, login, foto")]
  S -->|"isi yang tayang"| C["Cloudflare Workers<br/>membuat halaman"]
  C --> W["Warga"]
```

Perubahan yang ditayangkan terlihat paling lama 30 detik kemudian. Situs tidak perlu dibangun ulang.

**Alur isi:**

```mermaid
stateDiagram-v2
  direction LR
  state "Draf" as D
  state "Tayang" as T
  state "Diturunkan" as U
  [*] --> D: Simpan draf
  D --> T: Tayangkan
  T --> U: Turunkan
  U --> T: Tayangkan lagi
  U --> [*]: Hapus permanen
```

---

## Database

```mermaid
erDiagram
  USERS ||--o| ADMINS : "terdaftar sebagai"
  USERS |o--o{ KONTEN : "terakhir mengubah"
  KONTEN ||--o| TAYANG : "disalin saat tayang"
  USERS {
    uuid id PK
    text email
  }
  ADMINS {
    uuid user_id PK, FK
    text nama
    timestamptz dibuat
  }
  KONTEN {
    uuid id PK
    text jenis
    text slug
    jsonb data
    text status
    int urutan
    date tanggal_kunci
    timestamptz dibuat
    timestamptz diubah
    uuid diubah_oleh FK
  }
  TAYANG {
    uuid id PK, FK
    text jenis
    text slug
    int urutan
    date tanggal
    jsonb data
    text_array foto
    text ringkas
    timestamptz diubah
  }
```

| Tabel | Fungsi |
|-------|--------|
| `auth.users` | Akun login, dikelola Supabase |
| `admins` | Daftar akun yang berhak mengubah isi. Hanya bisa ditambah lewat dasbor Supabase |
| `konten` | Meja kerja admin: draf, isi yang diturunkan, dan perubahan yang belum tayang |
| `tayang` | Salinan yang dilihat pengunjung. Hanya tabel ini yang bisa dibaca umum |

Kolom `jenis` berisi salah satu dari: `berita`, `agenda`, `galeri`, `umkm`, `slide`, `potensi`, `profil`, `pemerintah`, `kontak`. Foto disimpan di bucket tertutup bernama `foto`.

Skema lengkap: [`supabase/1-skema.sql`](supabase/1-skema.sql)

---

## Keamanan

| Siapa | Bisa apa |
|-------|----------|
| Pengunjung | Membaca isi yang sedang tayang dan fotonya |
| Akun yang masuk tanpa kode authenticator | Sama dengan pengunjung |
| Akun yang tidak terdaftar di `admins` | Sama dengan pengunjung |
| Admin terdaftar dengan kode authenticator | Mengubah, menayangkan, menurunkan, menghapus |

- Aturan ini dijaga di database dengan Row Level Security, bukan hanya di tampilan.
- Sesi admin berakhir setelah 15 menit diam, paling lama 8 jam.
- Content Security Policy membatasi asal skrip dan koneksi di setiap halaman.
- Kunci `service_role` tidak dipakai situs ini dan tidak boleh ada di repositori.
- Aturan di atas diperiksa dengan `uji/uji-keamanan.mjs`. Cara menjalankannya ada di [panduan pemasangan](docs/PEMASANGAN.md#menguji-aturan-keamanan).

---

## Struktur Folder

```
padangratu_psw/
├── docs/
│   ├── PEMASANGAN.md        Pemasangan dan perawatan
│   └── screenshots/
├── public/                  Logo, ikon, dan foto bawaan
├── src/
│   ├── components/          Navbar, footer, kartu, peta, slide
│   ├── data/                Isi awal dan bentuk peta
│   ├── kelola/              Halaman admin: login, formulir, foto, cadangan
│   ├── layouts/             Kerangka halaman
│   ├── lib/                 Pembaca database, pengaturan, menu, mozaik
│   ├── pages/               Alamat halaman
│   ├── scripts/             Animasi peta, slide, galeri
│   ├── styles/              Warna dan gaya
│   ├── tampilan/            Isi setiap halaman publik
│   ├── middleware.ts        Header keamanan
│   └── worker.ts            Titik masuk Cloudflare
├── supabase/                Berkas SQL, dijalankan di SQL Editor
├── uji/                     Uji aturan keamanan
├── cloudflare.config.ts     Pengaturan situs
└── PANDUAN-ADMIN.md         Panduan untuk admin desa
```

**Berkas SQL:**

| Berkas | Kapan dijalankan |
|--------|------------------|
| `1-skema.sql` | Pertama kali, dan setiap berkas ini berubah. Aman diulang |
| `2-isi-awal.sql` | Sekali, setelah skema |
| `3-tambah-admin.sql` | Setiap menambah admin |
| `4-pulihkan-akun.sql` | Admin lupa kata sandi, HP hilang, atau berhenti |
| `5-isi-contoh.sql` | Masa percobaan |
| `6-hapus-contoh.sql` | Sebelum situs dibagikan ke warga |
| `7-galeri-percobaan.sql` | Masa percobaan |

---

## Menjalankan di Komputer

**Kebutuhan:** Node.js 22.12 atau lebih baru.

```bash
git clone https://github.com/georguess/padangratu_psw.git
cd padangratu_psw
npm install
npm run dev
```

Buka http://localhost:4321. Kalau `SUPABASE_URL` dan `SUPABASE_KUNCI` dikosongkan, situs memakai isi awal dari `src/data/isi-awal.json` dan halaman admin tidak bisa dipakai.

| Perintah | Guna |
|----------|------|
| `npm run dev` | Menjalankan situs di komputer |
| `npm run build` | Membangun situs untuk dipasang |
| `npm run preview` | Mencoba hasil build |
| `npm run deploy` | Memasang ke Cloudflare |

---

## Memasang ke Internet

1. **Supabase:** buat proyek, jalankan berkas SQL, lalu daftarkan admin.
2. **Turnstile:** buat widget CAPTCHA di Cloudflare.
3. **Pengaturan:** isi `cloudflare.config.ts`, lalu push ke GitHub.
4. **Cloudflare:** hubungkan repositori. Build command `npm run build`, deploy command `npx cf deploy`.
5. **Periksa:** masuk sebagai admin, tayangkan satu berita, lalu turunkan lagi.

Langkah rinci, pencadangan, pemulihan akun, dan domain `.desa.id` ada di [`docs/PEMASANGAN.md`](docs/PEMASANGAN.md).

---

## Panduan Admin

1. Buka alamat situs ditambah `/kelola-desa/`, lalu masuk dengan email, kata sandi, dan kode authenticator.
2. Pilih bagian yang mau diubah, misalnya **Berita**, lalu **Tambah berita**.
3. Isi judul, tanggal, cerita, dan foto.
4. Tekan **Pratinjau** untuk melihat hasilnya, lalu **Tayangkan**.

Penjelasan lengkap ada di [`PANDUAN-ADMIN.md`](PANDUAN-ADMIN.md).

---

## Screenshot

Berita, jadwal, produk, dan foto pada gambar berikut adalah isi percobaan.

### Halaman publik

| | |
|---|---|
| ![Peta dusun](docs/screenshots/02_peta_dusun.jpg) **Peta dusun** | ![Potensi desa](docs/screenshots/03_potensi.jpg) **Potensi desa** |
| ![Profil desa](docs/screenshots/04_profil.jpg) **Profil desa** | ![Pemerintah desa](docs/screenshots/05_pemerintah_desa.jpg) **Pemerintah desa** |
| ![Kegiatan](docs/screenshots/06_kegiatan.jpg) **Kegiatan dan berita** | ![UMKM](docs/screenshots/07_umkm.jpg) **Katalog UMKM** |
| ![Galeri](docs/screenshots/08_galeri.jpg) **Galeri** | |

### Tampilan HP

| Beranda | Menu | Galeri |
|---|---|---|
| ![Beranda di HP](docs/screenshots/09_hp_beranda.jpg) | ![Menu di HP](docs/screenshots/10_hp_menu.jpg) | ![Galeri di HP](docs/screenshots/11_hp_galeri.jpg) |

### Halaman admin

| Masuk | Menu | Daftar berita | Tulis berita |
|---|---|---|---|
| ![Masuk](docs/screenshots/12_admin_masuk.jpg) | ![Menu admin](docs/screenshots/13_admin_menu.jpg) | ![Daftar berita](docs/screenshots/14_admin_daftar_berita.jpg) | ![Tulis berita](docs/screenshots/15_admin_tulis_berita.jpg) |

---

## Pengaturan

Semua ada di bagian `pengaturan` pada [`cloudflare.config.ts`](cloudflare.config.ts). Nilainya memang boleh dilihat umum.

| Nama | Isi |
|------|-----|
| `SUPABASE_URL` | Alamat proyek Supabase |
| `SUPABASE_KUNCI` | Kunci publishable (`sb_publishable_...`), bukan `service_role` |
| `TURNSTILE_KUNCI_SITUS` | Site Key Turnstile, bukan Secret Key |
| `SITUS_ALAMAT` | Alamat situs tanpa garis miring di akhir |
| `SITUS_RESMI` | Isi `'ya'` setelah desa menyetujui isinya |

Berkas lain yang sering diubah: warna di `src/styles/global.css` (bagian `:root`), menu di `src/lib/menu.ts`, dan durasi animasi peta di `src/scripts/peta.ts`.

---

## Sumber Data dan Foto

- Data desa: Profil Desa Padang Ratu, 10 Agustus 2026.
- Denah dusun: Peta Desa 2024, digambar ulang di Figma.
- Batas kabupaten, kecamatan, dan desa: github.com/cahyadsn/wilayah_boundaries (MIT, Copyright (c) 2024 Cahya DSN), bentuknya disederhanakan.
- Peta kantor desa di halaman Kontak: © OpenStreetMap contributors (ODbL). Titik kantornya ada di `src/lib/petak.ts`.
- Logo WhatsApp: Simple Icons (CC0).
- Huruf judul di kartu kantor desa: Cormorant Garamond (SIL Open Font License 1.1).
- Foto Unsplash (unsplash.com/photos/ID): sawah `4_0G_pobG8M`, padi `VsNWi5gNIbE`, kakao `sFCOat9rphk`, kakao-pohon `jF3zJ1EFuNM`, biji-kakao `SCbq6uKCyMY`, kopi `fF9LOC5sMOQ`, kopi-jemur `i9Hgm8Cf-20`, sangrai `YC6RVdoTtIk`.

---

© 2027 KKN Reguler Universitas Lampung

-- Tiga berita, tiga produk, dan dua album foto, dan dua jadwal kegiatan CONTOH, supaya situs tidak kosong selama percobaan.
-- Jalankan sekali setelah 2-isi-awal.sql. Edit atau hapus semuanya sebelum SITUS_RESMI diubah jadi 'ya'.
-- Kalau dijalankan ulang, contoh yang masih ada tidak ditimpa, tapi yang sudah dihapus akan muncul lagi.

insert into public.konten (id, jenis, slug, urutan, data) values
  ('00000000-0000-4000-9000-000000000101', 'berita', 'berita-1', 1, '{"judul": "Contoh berita: kerja bakti di dusun", "isi": "Ini teks contoh untuk melihat bentuk halaman berita. Ganti dengan cerita kegiatan yang sebenarnya.\n\nParagraf dipisahkan dengan satu baris kosong. Foto pertama dipakai sebagai sampul, foto lain tampil di bawah tulisan.", "foto": ["bawaan:sawah"], "slide": true, "pilihan_tanggal": "pilih", "tanggal": "2026-12-20"}'),
  ('00000000-0000-4000-9000-000000000102', 'berita', 'berita-2', 2, '{"judul": "Contoh berita: dokumentasi yang terlambat dikirim", "isi": "Kegiatan tanggal 5 Desember, fotonya baru diterima dua minggu kemudian. Berita tetap bertanggal 5 Desember dan urutannya mengikuti tanggal itu.", "foto": ["bawaan:kopi-jemur", "bawaan:kopi"], "slide": false, "pilihan_tanggal": "pilih", "tanggal": "2026-12-05"}'),
  ('00000000-0000-4000-9000-000000000103', 'berita', 'berita-3', 3, '{"judul": "Contoh berita: pertemuan kelompok tani", "isi": "Teks contoh untuk melihat tampilan tiga kartu berita dalam satu baris.", "foto": ["bawaan:padi"], "slide": false, "pilihan_tanggal": "pilih", "tanggal": "2026-11-18"}'),
  ('00000000-0000-4000-9000-000000000201', 'umkm', 'produk-1', 1, '{"nama": "Contoh: kopi bubuk", "pemilik": "Nama pemilik", "kategori": "Makanan & minuman", "deskripsi": "Teks contoh. Isi dengan cerita singkat produk, ukuran kemasan, dan cara memesan.", "harga": "Rp … / bungkus", "wa": "", "foto": ["bawaan:sangrai"]}'),
  ('00000000-0000-4000-9000-000000000202', 'umkm', 'produk-2', 2, '{"nama": "Contoh: biji kakao kering", "pemilik": "Nama pemilik", "kategori": "Hasil kebun", "deskripsi": "Teks contoh. Isi dengan cerita singkat produk, ukuran kemasan, dan cara memesan.", "harga": "Rp … / kg", "wa": "", "foto": ["bawaan:biji-kakao"]}'),
  ('00000000-0000-4000-9000-000000000203', 'umkm', 'produk-3', 3, '{"nama": "Contoh: beras", "pemilik": "Nama pemilik", "kategori": "Hasil kebun", "deskripsi": "Teks contoh. Isi dengan cerita singkat produk, ukuran kemasan, dan cara memesan.", "harga": "Rp … / kg", "wa": "", "foto": ["bawaan:padi"]}'),
  ('00000000-0000-4000-9000-000000000301', 'galeri', 'album-1', 1, '{"judul": "Contoh album: kebun dan hasilnya", "isi": "Foto contoh dari Unsplash, bukan foto desa. Ganti dengan foto kegiatan yang sebenarnya.", "foto": ["bawaan:kakao", "bawaan:kakao-pohon", "bawaan:biji-kakao", "bawaan:kopi", "bawaan:kopi-jemur", "bawaan:sangrai"], "pilihan_tanggal": "pilih", "tanggal": "2026-12-15"}'),
  ('00000000-0000-4000-9000-000000000302', 'galeri', 'album-2', 2, '{"judul": "Contoh album: persawahan", "isi": "Foto contoh dari Unsplash, bukan foto desa.", "foto": ["bawaan:sawah", "bawaan:padi"], "pilihan_tanggal": "pilih", "tanggal": "2026-11-30"}')
on conflict do nothing;

-- Jadwal contoh: 14 dan 30 hari setelah berkas ini dijalankan
insert into public.konten (id, jenis, slug, urutan, data) values
  ('00000000-0000-4000-9000-000000000401', 'agenda', 'jadwal-1', 1, jsonb_build_object('judul', 'Contoh jadwal: gotong royong', 'pilihan_tanggal', 'pilih', 'tanggal', (current_date + 14)::text, 'waktu', '07.30 sampai selesai', 'tempat', 'Balai desa', 'isi', 'Teks contoh. Isi dengan keterangan kegiatan yang sebenarnya.')),
  ('00000000-0000-4000-9000-000000000402', 'agenda', 'jadwal-2', 2, jsonb_build_object('judul', 'Contoh jadwal: pertemuan warga', 'pilihan_tanggal', 'pilih', 'tanggal', (current_date + 30)::text, 'waktu', '19.30', 'tempat', 'Balai desa', 'isi', ''))
on conflict do nothing;

insert into public.tayang (id, jenis, slug, tanggal, data)
select id, jenis, slug, (data ->> 'tanggal')::date, data from public.konten
where id::text like '00000000-0000-4000-9000-%' and status = 'draf'
on conflict do nothing;

select jenis, coalesce(data ->> 'judul', data ->> 'nama') as isi, status from public.konten
where id::text like '00000000-0000-4000-9000-%' order by jenis, urutan;

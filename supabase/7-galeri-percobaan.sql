-- Lima album percobaan untuk melihat susunan galeri. Jalankan setelah 1-skema.sql versi terbaru.
-- Fotonya dari Unsplash, BUKAN foto desa. Hapus lagi dengan 6-hapus-contoh.sql sebelum situs dibagikan.

insert into public.konten (id, jenis, slug, urutan, data) values
  ('00000000-0000-4000-9000-000000000501', 'galeri', 'galeri-coba-1', 1, '{"judul": "Hamparan sawah di musim tanam", "isi": "Foto ilustrasi. Ganti dengan foto kegiatan desa yang sebenarnya.", "kategori": "Pertanian & kebun", "foto": ["bawaan:sawah"], "pilihan_tanggal": "pilih", "tanggal": "2026-12-18"}'),
  ('00000000-0000-4000-9000-000000000502', 'galeri', 'galeri-coba-2', 2, '{"judul": "Buah kakao menjelang panen", "isi": "Foto ilustrasi. Ganti dengan foto kegiatan desa yang sebenarnya.", "kategori": "Pertanian & kebun", "foto": ["bawaan:kakao-pohon"], "pilihan_tanggal": "pilih", "tanggal": "2026-12-14"}'),
  ('00000000-0000-4000-9000-000000000503', 'galeri', 'galeri-coba-3', 3, '{"judul": "Menyangrai biji kopi", "isi": "Foto ilustrasi. Ganti dengan foto kegiatan desa yang sebenarnya.", "kategori": "Hasil olahan", "foto": ["bawaan:sangrai"], "pilihan_tanggal": "pilih", "tanggal": "2026-12-10"}'),
  ('00000000-0000-4000-9000-000000000504', 'galeri', 'galeri-coba-4', 4, '{"judul": "Buah kopi merah siap petik", "isi": "Foto ilustrasi. Ganti dengan foto kegiatan desa yang sebenarnya.", "kategori": "Pertanian & kebun", "foto": ["bawaan:kopi"], "pilihan_tanggal": "pilih", "tanggal": "2026-12-06"}'),
  ('00000000-0000-4000-9000-000000000505', 'galeri', 'galeri-coba-5', 5, '{"judul": "Menjemur kopi setelah panen", "isi": "Foto ilustrasi. Ganti dengan foto kegiatan desa yang sebenarnya.", "kategori": "Hasil olahan", "foto": ["bawaan:kopi-jemur"], "pilihan_tanggal": "pilih", "tanggal": "2026-12-02"}')
on conflict do nothing;

insert into public.tayang (id, jenis, slug, tanggal, data)
select id, jenis, slug, (data ->> 'tanggal')::date, data from public.konten
where id::text like '00000000-0000-4000-9000-00000000050%' and status = 'draf'
on conflict do nothing;

select data ->> 'judul' as judul, data ->> 'kategori' as kategori, status from public.konten
where id::text like '00000000-0000-4000-9000-00000000050%' order by urutan;

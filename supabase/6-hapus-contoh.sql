-- Menghapus permanen album percobaan dari 7-galeri-percobaan.sql yang fotonya belum diganti, dan isi CONTOH dari 5-isi-contoh.sql yang judulnya masih diawali kata "Contoh".
-- Contoh yang judulnya sudah kamu ganti tidak ikut terhapus, begitu juga isi yang kamu buat sendiri.

delete from public.konten
where id::text like '00000000-0000-4000-9000-%'
  and coalesce(data ->> 'judul', data ->> 'nama') ilike 'contoh%'
  and not exists (select 1 from public.tayang t where t.id = konten.id and coalesce(t.data ->> 'judul', t.data ->> 'nama') not ilike 'contoh%')
   or (id::text like '00000000-0000-4000-9000-00000000050%' and data -> 'foto' ->> 0 like 'bawaan:%')
returning jenis, coalesce(data ->> 'judul', data ->> 'nama') as dihapus;

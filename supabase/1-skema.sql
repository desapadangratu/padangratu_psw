-- =====================================================================
-- Situs Desa Padang Ratu: tabel, aturan keamanan (RLS), dan foto.
-- Jalankan SEKALI di Supabase > SQL Editor. Aman kalau terjalankan ulang.
--
-- Gagasan dasarnya:
--   konten  = meja kerja admin (draf, yang diturunkan, perubahan yang belum tayang)
--   tayang  = salinan yang dilihat pengunjung. Hanya tabel ini yang bisa dibaca umum.
-- Admin yang sah = terdaftar di tabel admins DAN masuk dengan kode authenticator (aal2).
-- =====================================================================
create schema if not exists privat;
revoke all on schema privat from public;
grant usage on schema privat to anon, authenticated;

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nama    text not null check (length(nama) between 1 and 80),
  dibuat  timestamptz not null default now()
);

create table if not exists public.konten (
  id            uuid primary key default gen_random_uuid(),
  jenis         text not null check (jenis in ('berita','agenda','galeri','umkm','slide','potensi','profil','pemerintah','kontak')),
  slug          text not null default '',
  data          jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and length(data::text) <= 60000),
  status        text not null default 'draf' check (status in ('draf','tayang','turun')),
  urutan        int  not null default 0,
  tanggal_kunci date,
  dibuat        timestamptz not null default now(),
  diubah        timestamptz not null default now(),
  diubah_oleh   uuid references auth.users (id) on delete set null
);
-- Untuk database yang dibuat sebelum ada galeri dan agenda
alter table public.konten drop constraint if exists konten_jenis_check;
alter table public.konten add constraint konten_jenis_check check (jenis in ('berita','agenda','galeri','umkm','slide','potensi','profil','pemerintah','kontak'));
create unique index if not exists konten_slug on public.konten (jenis, slug);
-- Profil, pemerintah, dan kontak masing-masing hanya satu
create unique index if not exists konten_tunggal on public.konten (jenis) where jenis in ('profil','pemerintah','kontak');

create table if not exists public.tayang (
  id      uuid primary key references public.konten (id) on delete cascade,
  jenis   text not null,
  slug    text not null,
  urutan  int  not null default 0,
  tanggal date,
  data    jsonb not null,
  foto    text[] not null default '{}',
  ringkas text not null default '',
  diubah  timestamptz not null default now(),
  unique (jenis, slug)
);
create index if not exists tayang_foto on public.tayang using gin (foto);

-- ---------------------------------------------------------------------
-- Siapa admin yang sah
-- ---------------------------------------------------------------------
create or replace function privat.admin_sah() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

create or replace function privat.hari_ini() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- Foto boleh dilihat umum hanya kalau dipakai isi yang sedang tayang
create or replace function privat.foto_tayang(nama text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tayang t where t.foto @> array[split_part(nama, '/', 1)]);
$$;

-- ---------------------------------------------------------------------
-- Pemeriksaan isi. Berlaku juga kalau seseorang menulis langsung ke tabel.
-- ---------------------------------------------------------------------
create or replace function privat.periksa_konten() returns trigger
language plpgsql set search_path = '' as $$
declare dasar text;
begin
  if tg_op = 'INSERT' then
    if new.jenis in ('profil','pemerintah','kontak') then
      new.slug := new.jenis;
    elsif new.slug = '' then
      dasar := trim(both '-' from left(regexp_replace(lower(coalesce(nullif(new.data ->> 'judul', ''), new.data ->> 'nama', '')), '[^a-z0-9]+', '-', 'g'), 60));
      new.slug := case when dasar = '' then '' else dasar || '-' end || left(new.id::text, 6);
    end if;
  else
    -- Alamat halaman tidak ikut berubah saat judul diedit, supaya tautan yang sudah dibagikan tetap hidup
    new.id := old.id; new.jenis := old.jenis; new.slug := old.slug; new.dibuat := old.dibuat;
  end if;
  if new.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or new.slug = 'halaman' then raise exception 'Alamat halaman salah.'; end if;
  if tg_op = 'INSERT' then
    if new.status = 'tayang' then new.status := 'draf'; end if;
  elsif (new.status = 'tayang') <> exists (select 1 from public.tayang t where t.id = new.id) then
    raise exception 'Status tidak bisa diubah langsung. Pakai tombol Tayangkan atau Turunkan.';
  end if;
  new.diubah_oleh := auth.uid();
  return new;
end $$;
drop trigger if exists periksa on public.konten;
create trigger periksa before insert or update on public.konten for each row execute function privat.periksa_konten();

create or replace function privat.periksa_tayang() returns trigger
language plpgsql set search_path = '' as $$
declare
  d jsonb := new.data;
  k public.konten;
  boleh text[] := case new.jenis
    when 'berita'     then array['judul','isi','foto','slide']
    when 'agenda'     then array['judul','waktu','tempat','isi','foto']
    when 'galeri'     then array['judul','isi','kategori','foto']
    when 'umkm'       then array['nama','pemilik','kategori','deskripsi','harga','wa','foto']
    when 'slide'      then array['judul','teks','foto','tautan','ajakan']
    when 'potensi'    then array['judul','teks','foto']
    when 'profil'     then array['pembuka_judul','pembuka_teks','letak','sejarah','batas','jarak','fasilitas','penduduk','dusun']
    when 'pemerintah' then array['perangkat','kadus','bpd','kades']
    when 'kontak'     then array['alamat','jam','telepon','whatsapp','email','maps'] end;
begin
  select * into k from public.konten where id = new.id;
  if k.id is null then raise exception 'Isi tidak ditemukan.'; end if;
  new.jenis := k.jenis; new.slug := k.slug; new.urutan := k.urutan;
  -- Hanya bagian yang memang untuk umum yang ikut tayang
  select coalesce(jsonb_object_agg(e.key, e.value), '{}') into d from jsonb_each(d) e where e.key = any (boleh);

  if d ? 'foto' and (jsonb_typeof(d -> 'foto') <> 'array' or jsonb_array_length(d -> 'foto') > case new.jenis when 'galeri' then 20 else 8 end
     or exists (select 1 from jsonb_array_elements_text(d -> 'foto') f where f !~ '^([0-9a-f-]{36}|bawaan:[a-z-]{2,30})$')) then
    raise exception 'Daftar foto salah.';
  end if;
  new.foto := array(select jsonb_array_elements_text(coalesce(d -> 'foto', '[]')));
  -- Foto perangkat desa dan BPD ada di kolom ketiga tiap baris: [nama, jabatan, foto]
  if new.jenis = 'pemerintah' then
    new.foto := array(select r ->> 2 from unnest(array['perangkat','bpd']) n, jsonb_array_elements(case when jsonb_typeof(d -> n) = 'array' then d -> n else '[]' end) r where coalesce(r ->> 2, '') <> '');
    if cardinality(new.foto) > 60 or exists (select 1 from unnest(new.foto) f where f !~ '^[0-9a-f-]{36}$') then raise exception 'Foto perangkat desa salah.'; end if;
  end if;

  if new.jenis in ('berita','galeri','agenda') then
    if length(trim(coalesce(d ->> 'judul', ''))) not between 1 and 140 then raise exception 'Judul wajib diisi, paling panjang 140 huruf.'; end if;
    if new.jenis = 'galeri' and cardinality(new.foto) = 0 then raise exception 'Album perlu minimal satu foto.'; end if;
    if new.jenis = 'berita' and length(trim(coalesce(d ->> 'isi', ''))) = 0 then raise exception 'Isi berita masih kosong.'; end if;
    if new.tanggal is null then raise exception 'Tanggal kegiatan belum dipilih.'; end if;
    if new.jenis = 'agenda' and new.tanggal > privat.hari_ini() + 730 then raise exception 'Tanggalnya lebih dari dua tahun lagi. Cek lagi tahunnya.'; end if;
    if new.jenis <> 'agenda' and new.tanggal > privat.hari_ini() then raise exception 'Tanggal tidak boleh di masa depan. Cek lagi tahunnya.'; end if;
    if new.tanggal < date '1945-01-01' then raise exception 'Tanggalnya terlalu lama. Cek lagi tahunnya.'; end if;
    if d -> 'slide' = 'true' and cardinality(new.foto) = 0 then raise exception 'Berita yang tampil di slide perlu foto.'; end if;
  else
    new.tanggal := null;
  end if;
  if new.jenis = 'umkm' then
    if length(trim(coalesce(d ->> 'nama', ''))) not between 1 and 100 then raise exception 'Nama produk wajib diisi.'; end if;
    if length(trim(coalesce(d ->> 'deskripsi', ''))) = 0 then raise exception 'Deskripsi produk masih kosong.'; end if;
  end if;
  if new.jenis in ('slide','potensi') and length(trim(coalesce(d ->> 'judul', ''))) not between 1 and 80 then raise exception 'Judul wajib diisi, paling panjang 80 huruf.'; end if;
  if new.jenis = 'slide' then
    if cardinality(new.foto) = 0 then raise exception 'Slide perlu satu foto.'; end if;
    if coalesce(d ->> 'tautan', '') !~ '^/[a-z0-9/#-]*$' then raise exception 'Tujuan tombol slide salah.'; end if;
  end if;
  if coalesce(d ->> 'wa', d ->> 'whatsapp', '') <> '' and regexp_replace(coalesce(d ->> 'wa', d ->> 'whatsapp'), '[^0-9]', '', 'g') !~ '^(0|62)8[0-9]{7,12}$' then
    raise exception 'Nomor WhatsApp salah. Contoh: 081234567890.';
  end if;
  if coalesce(d ->> 'maps', '') <> '' and d ->> 'maps' !~ '^https://(maps\.app\.goo\.gl|www\.google\.com/maps|maps\.google\.com|goo\.gl/maps)[/?]' then
    raise exception 'Tautan Google Maps salah. Salin dari tombol Bagikan di Google Maps.';
  end if;
  new.data := d;
  -- Cuplikan untuk kartu, supaya daftar berita tidak perlu memuat seluruh isi
  new.ringkas := left(regexp_replace(coalesce(d ->> 'isi', ''), '\s+', ' ', 'g'), 220);
  new.diubah := now();
  return new;
end $$;
drop trigger if exists periksa on public.tayang;
create trigger periksa before insert or update on public.tayang for each row execute function privat.periksa_tayang();

-- Status di meja kerja selalu mengikuti kenyataan
create or replace function privat.ikuti_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.konten set status = 'turun' where id = old.id;
  else
    update public.konten set status = 'tayang' where id = new.id and status <> 'tayang';
  end if;
  return null;
end $$;
drop trigger if exists status on public.tayang;
create trigger status after insert or delete on public.tayang for each row execute function privat.ikuti_status();

-- ---------------------------------------------------------------------
-- Hak akses. Semua ditutup dulu, lalu dibuka seperlunya.
-- ---------------------------------------------------------------------
revoke all on public.admins, public.konten, public.tayang from public, anon, authenticated;
grant select on public.tayang to anon, authenticated;
grant insert, update, delete on public.tayang to authenticated;
grant select, insert, update, delete on public.konten to authenticated;
grant select on public.admins to authenticated;

alter table public.admins enable row level security;
alter table public.konten enable row level security;
alter table public.tayang enable row level security;

drop policy if exists "lihat baris sendiri" on public.admins;
create policy "lihat baris sendiri" on public.admins for select to authenticated using (user_id = (select auth.uid()));
-- Sengaja tidak ada aturan tulis untuk admins: admin baru hanya bisa ditambah lewat dashboard Supabase.

drop policy if exists "admin baca" on public.konten;
drop policy if exists "admin tambah" on public.konten;
drop policy if exists "admin ubah" on public.konten;
drop policy if exists "admin hapus yang diturunkan" on public.konten;
create policy "admin baca" on public.konten for select to authenticated using ((select privat.admin_sah()));
create policy "admin tambah" on public.konten for insert to authenticated with check ((select privat.admin_sah()));
create policy "admin ubah" on public.konten for update to authenticated using ((select privat.admin_sah())) with check ((select privat.admin_sah()));
create policy "admin hapus yang diturunkan" on public.konten for delete to authenticated using ((select privat.admin_sah()) and status = 'turun');

drop policy if exists "umum baca" on public.tayang;
drop policy if exists "admin tambah" on public.tayang;
drop policy if exists "admin ubah" on public.tayang;
drop policy if exists "admin turunkan" on public.tayang;
create policy "umum baca" on public.tayang for select to anon, authenticated using (true);
create policy "admin tambah" on public.tayang for insert to authenticated with check ((select privat.admin_sah()));
create policy "admin ubah" on public.tayang for update to authenticated using ((select privat.admin_sah())) with check ((select privat.admin_sah()));
create policy "admin turunkan" on public.tayang for delete to authenticated using ((select privat.admin_sah()) and jenis not in ('profil','pemerintah','kontak'));

-- ---------------------------------------------------------------------
-- Tombol-tombol di halaman admin. Berjalan dengan hak pemanggil, jadi RLS tetap berlaku.
-- ---------------------------------------------------------------------
create or replace function public.simpan(p_id uuid, p_jenis text, p_data jsonb, p_diubah timestamptz default null) returns public.konten
language plpgsql security invoker set search_path = '' as $$
declare k public.konten;
begin
  if not privat.admin_sah() then raise exception 'Akun ini tidak berhak.' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.konten (jenis, data, urutan)
    values (p_jenis, p_data, coalesce((select max(urutan) + 1 from public.konten where jenis = p_jenis), 0)) returning * into k;
    return k;
  end if;
  select * into k from public.konten where id = p_id for update;
  if k.id is null then raise exception 'Isi ini sudah tidak ada. Muat ulang halaman.'; end if;
  if p_diubah is not null and k.diubah <> p_diubah then raise exception 'Isi ini baru saja diubah admin lain. Muat ulang dulu supaya perubahannya tidak tertimpa.'; end if;
  update public.konten set data = p_data, diubah = now() where id = p_id returning * into k;
  return k;
end $$;

create or replace function public.tayangkan(p_id uuid) returns public.konten
language plpgsql security invoker set search_path = '' as $$
declare k public.konten; t date;
begin
  if not privat.admin_sah() then raise exception 'Akun ini tidak berhak.' using errcode = '42501'; end if;
  select * into k from public.konten where id = p_id for update;
  if k.id is null then raise exception 'Isi ini sudah tidak ada. Muat ulang halaman.'; end if;
  if k.jenis in ('berita','galeri','agenda') then
    if coalesce(k.data ->> 'pilihan_tanggal', 'hari-ini') = 'hari-ini' then
      -- Dikunci saat pertama tayang: menayangkan ulang tidak menggeser tanggalnya
      t := coalesce(k.tanggal_kunci, privat.hari_ini());
      update public.konten set tanggal_kunci = t where id = p_id;
    else
      if coalesce(k.data ->> 'tanggal', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Tanggal kegiatan belum dipilih.'; end if;
      begin t := (k.data ->> 'tanggal')::date;
      exception when others then raise exception 'Tanggal kegiatan salah.'; end;
    end if;
  end if;
  insert into public.tayang (id, jenis, slug, tanggal, data) values (p_id, k.jenis, k.slug, t, k.data)
  on conflict (id) do update set tanggal = excluded.tanggal, data = excluded.data;
  select * into k from public.konten where id = p_id;
  return k;
end $$;

create or replace function public.turunkan(p_id uuid) returns public.konten
language plpgsql security invoker set search_path = '' as $$
declare k public.konten;
begin
  if not privat.admin_sah() then raise exception 'Akun ini tidak berhak.' using errcode = '42501'; end if;
  select * into k from public.konten where id = p_id for update;
  if k.id is null then raise exception 'Isi ini sudah tidak ada. Muat ulang halaman.'; end if;
  if k.jenis in ('profil','pemerintah','kontak') then raise exception 'Halaman ini tidak bisa diturunkan. Kosongkan bagian yang tidak ingin tampil.'; end if;
  if k.status = 'tayang' then delete from public.tayang where id = p_id;
  else update public.konten set status = 'turun' where id = p_id; end if;
  select * into k from public.konten where id = p_id;
  return k;
end $$;

-- Mengembalikan daftar foto yang tidak dipakai isi lain, supaya berkasnya ikut dihapus
create or replace function public.hapus(p_id uuid) returns text[]
language plpgsql security invoker set search_path = '' as $$
declare k public.konten;
begin
  if not privat.admin_sah() then raise exception 'Akun ini tidak berhak.' using errcode = '42501'; end if;
  delete from public.konten where id = p_id and status = 'turun' returning * into k;
  if k.id is null then raise exception 'Hanya isi yang sudah diturunkan yang bisa dihapus permanen.'; end if;
  return array(select f from jsonb_array_elements_text(case when jsonb_typeof(k.data -> 'foto') = 'array' then k.data -> 'foto' else '[]' end) f
    where f ~ '^[0-9a-f-]{36}$'
      and not exists (select 1 from public.konten o where o.data -> 'foto' @> to_jsonb(array[f]))
      and not exists (select 1 from public.tayang o where o.foto @> array[f]));
end $$;

create or replace function public.atur_urutan(p_jenis text, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not privat.admin_sah() then raise exception 'Akun ini tidak berhak.' using errcode = '42501'; end if;
  update public.konten k set urutan = u.n from unnest(p_ids) with ordinality u(id, n) where k.id = u.id and k.jenis = p_jenis;
  update public.tayang t set data = t.data where t.jenis = p_jenis; -- pemicu menyalin urutan baru
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.simpan, public.tayangkan, public.turunkan, public.hapus, public.atur_urutan to authenticated;
revoke execute on all functions in schema privat from public;
grant execute on function privat.admin_sah, privat.hari_ini to authenticated;
grant execute on function privat.foto_tayang to anon, authenticated;

-- ---------------------------------------------------------------------
-- Foto: bucket tertutup, hanya JPG, paling besar 3 MB
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "umum lihat foto yang tayang" on storage.objects;
drop policy if exists "admin lihat foto" on storage.objects;
drop policy if exists "admin unggah foto" on storage.objects;
drop policy if exists "admin ganti foto" on storage.objects;
drop policy if exists "admin hapus foto" on storage.objects;
create policy "umum lihat foto yang tayang" on storage.objects for select to anon, authenticated using (bucket_id = 'foto' and privat.foto_tayang(name));
create policy "admin lihat foto" on storage.objects for select to authenticated using (bucket_id = 'foto' and (select privat.admin_sah()));
create policy "admin unggah foto" on storage.objects for insert to authenticated with check (bucket_id = 'foto' and (select privat.admin_sah()) and name ~ '^[0-9a-f-]{36}/(1600|800|og)\.jpg$');
create policy "admin ganti foto" on storage.objects for update to authenticated using (bucket_id = 'foto' and (select privat.admin_sah())) with check (bucket_id = 'foto' and (select privat.admin_sah()) and name ~ '^[0-9a-f-]{36}/(1600|800|og)\.jpg$');
create policy "admin hapus foto" on storage.objects for delete to authenticated using (bucket_id = 'foto' and (select privat.admin_sah()));

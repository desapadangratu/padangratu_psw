-- Menambah admin. Buat akunnya dulu di Authentication > Users > Add user (centang Auto Confirm User),
-- lalu ganti email dan nama di bawah, dan jalankan.
insert into public.admins (user_id, nama)
select id, 'NAMA ADMIN' from auth.users where email = 'email@contoh.com'
on conflict (user_id) do update set nama = excluded.nama
returning nama;
-- Kalau hasilnya kosong (0 baris), emailnya belum ada di Authentication > Users.

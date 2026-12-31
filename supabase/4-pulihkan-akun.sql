-- Dipakai pemegang akun Supabase desa kalau admin lupa kata sandi atau kehilangan HP.
-- Tidak lewat email. Ganti emailnya, lalu jalankan HANYA bagian yang diperlukan.

-- A. Lupa kata sandi: buat kata sandi sementara, lalu minta admin menggantinya di menu Akun.
update auth.users set encrypted_password = extensions.crypt('GANTI-kata-sandi-sementara', extensions.gen_salt('bf'))
where email = 'email@contoh.com';

-- B. HP hilang: hapus authenticator lama. Saat masuk berikutnya, admin memindai kode QR baru.
delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'email@contoh.com');

-- C. Keluarkan dari semua perangkat. Jalankan setelah A atau B.
delete from auth.sessions where user_id = (select id from auth.users where email = 'email@contoh.com');

-- D. Cabut akses admin yang sudah berhenti.
delete from public.admins where user_id = (select id from auth.users where email = 'email@contoh.com');

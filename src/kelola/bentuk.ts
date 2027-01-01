// Susunan formulir untuk tiap jenis isi.
export type Jenis = 'berita' | 'agenda' | 'galeri' | 'umkm' | 'slide' | 'potensi' | 'profil' | 'pemerintah' | 'kontak';
export interface Bidang {
  k: string; label: string; bantuan?: string; wajib?: boolean; batas?: number; contoh?: string;
  tipe: 'teks' | 'panjang' | 'foto' | 'pilih' | 'centang' | 'tanggal' | 'tanggal-agenda' | 'angka' | 'baris' | 'dusun';
  pilihan?: [string, string][]; kolom?: string[]; tetap?: boolean; ketik?: string; berfoto?: boolean;
}
export interface Bentuk { nama: string; satu: string; judul: string; tunggal?: boolean; bertanggal?: boolean; bertahap?: boolean; kosong: Record<string, any>; bidang: Bidang[] }

const foto = (batas: number, bantuan: string): Bidang => ({ k: 'foto', label: batas > 1 ? `Foto (paling banyak ${batas})` : 'Foto', tipe: 'foto', batas, bantuan });
const kategori = ['Makanan & minuman', 'Hasil kebun', 'Kerajinan', 'Jasa', 'Lainnya'];

const kategoriGaleri = ['Gotong royong', 'Musyawarah', 'Seni & budaya', 'Kesehatan', 'Olahraga', 'Pertanian & kebun', 'Hasil olahan', 'Pemberdayaan', 'Kegiatan KKN', 'Lainnya'];

export const BENTUK: Record<Jenis, Bentuk> = {
  berita: {
    nama: 'Berita', satu: 'berita', judul: 'judul', bertanggal: true, kosong: { judul: '', pilihan_tanggal: 'hari-ini', tanggal: '', isi: '', foto: [], slide: false },
    bidang: [
      { k: 'judul', label: 'Judul', tipe: 'teks', wajib: true, batas: 140 },
      { k: 'tanggal', label: 'Tanggal kegiatan', tipe: 'tanggal' },
      { k: 'isi', label: 'Cerita', tipe: 'panjang', wajib: true, batas: 20000, bantuan: 'Kosongkan satu baris untuk membuat paragraf baru.' },
      foto(6, 'Foto pertama jadi sampul. Jangan unggah KTP, KK, atau NIK. Untuk foto anak, minta izin orang tuanya.'),
      { k: 'slide', label: 'Tampilkan juga di slide Beranda', tipe: 'centang' },
    ],
  },
  agenda: {
    nama: 'Kegiatan mendatang', satu: 'jadwal', judul: 'judul', bertanggal: true, kosong: { judul: '', pilihan_tanggal: 'pilih', tanggal: '', waktu: '', tempat: '', isi: '', foto: [] },
    bidang: [
      { k: 'judul', label: 'Nama kegiatan', tipe: 'teks', wajib: true, batas: 140, contoh: 'Posyandu balita Dusun Pagar Banyu' },
      { k: 'tanggal', label: 'Tanggal pelaksanaan', tipe: 'tanggal-agenda', wajib: true, bantuan: 'Setelah tanggal ini lewat, jadwalnya otomatis hilang dari situs.' },
      { k: 'waktu', label: 'Jam', tipe: 'teks', batas: 60, contoh: '08.00 sampai selesai' },
      { k: 'tempat', label: 'Tempat', tipe: 'teks', batas: 120, contoh: 'Balai desa' },
      { k: 'isi', label: 'Keterangan', tipe: 'panjang', batas: 1000, bantuan: 'Boleh dikosongkan. Misalnya apa yang perlu dibawa.' },
      foto(1, 'Boleh dikosongkan. Bisa foto atau poster kegiatan.'),
    ],
  },
  galeri: {
    nama: 'Galeri', satu: 'album', judul: 'judul', bertanggal: true, kosong: { judul: '', pilihan_tanggal: 'hari-ini', tanggal: '', isi: '', kategori: 'Lainnya', foto: [] },
    bidang: [
      { k: 'judul', label: 'Nama album', tipe: 'teks', wajib: true, batas: 140, contoh: 'Gotong royong di Dusun Pagar Banyu' },
      { k: 'kategori', label: 'Kategori', tipe: 'pilih', pilihan: ['', ...kategoriGaleri].map((x) => [x, x || 'Pilih kategori']) },
      { k: 'tanggal', label: 'Tanggal kegiatan', tipe: 'tanggal' },
      foto(20, 'Bisa pilih banyak foto sekaligus. Foto pertama jadi sampul. Untuk foto anak, minta izin orang tuanya.'),
      { k: 'isi', label: 'Keterangan', tipe: 'panjang', batas: 1000, bantuan: 'Boleh dikosongkan.' },
    ],
  },
  umkm: {
    nama: 'UMKM', satu: 'produk', judul: 'nama', bertahap: true, kosong: { nama: '', pemilik: '', kategori: kategori[0], deskripsi: '', harga: '', wa: '', foto: [] },
    bidang: [
      { k: 'nama', label: 'Nama produk', tipe: 'teks', wajib: true, batas: 100, contoh: 'Kopi bubuk robusta Padang Ratu' },
      { k: 'pemilik', label: 'Nama pemilik atau usaha', tipe: 'teks', batas: 80 },
      { k: 'kategori', label: 'Kategori', tipe: 'pilih', pilihan: kategori.map((x) => [x, x]) },
      { k: 'deskripsi', label: 'Deskripsi', tipe: 'panjang', wajib: true, batas: 3000 },
      { k: 'harga', label: 'Harga', tipe: 'teks', batas: 60, contoh: 'Rp 25.000 / bungkus' },
      { k: 'wa', label: 'Nomor WhatsApp penjual', tipe: 'teks', ketik: 'tel', batas: 20, contoh: '081234567890', bantuan: 'Nomor ini tampil untuk umum. Pastikan pemiliknya setuju.' },
      foto(6, 'Foto pertama tampil di katalog.'),
    ],
  },
  slide: {
    nama: 'Slide Beranda', satu: 'slide', judul: 'judul', bertahap: true, kosong: { judul: '', teks: '', tautan: '/profil/', ajakan: 'Lihat', foto: [] },
    bidang: [
      { k: 'judul', label: 'Judul', tipe: 'teks', wajib: true, batas: 80 },
      { k: 'teks', label: 'Kalimat pendek', tipe: 'panjang', batas: 200 },
      foto(1, 'Pakai foto mendatar supaya tidak terpotong.'),
      { k: 'tautan', label: 'Tombolnya membuka', tipe: 'pilih', pilihan: [['/profil/', 'Profil desa'], ['/#potensi', 'Potensi'], ['/#peta', 'Peta desa'], ['/umkm/', 'UMKM'], ['/profil/pemerintah/', 'Pemerintah desa'], ['/berita/', 'Kegiatan'], ['/galeri/', 'Galeri'], ['/kontak/', 'Kontak']] },
      { k: 'ajakan', label: 'Tulisan di tombol', tipe: 'teks', batas: 30 },
    ],
  },
  potensi: {
    nama: 'Potensi desa', satu: 'potensi', judul: 'judul', bertahap: true, kosong: { judul: '', teks: '', foto: [] },
    bidang: [
      { k: 'judul', label: 'Nama potensi', tipe: 'teks', wajib: true, batas: 80 },
      { k: 'teks', label: 'Penjelasan singkat', tipe: 'panjang', batas: 400 },
      foto(1, 'Kalau ada fotonya, tampil sebagai kartu besar. Kalau tidak, tampil sebagai tulisan saja.'),
    ],
  },
  profil: {
    nama: 'Profil Desa', satu: 'profil desa', judul: '', tunggal: true, kosong: {},
    bidang: [
      { k: 'pembuka_judul', label: 'Judul perkenalan di Beranda', tipe: 'teks', batas: 80 },
      { k: 'pembuka_teks', label: 'Perkenalan di Beranda', tipe: 'panjang', batas: 800 },
      { k: 'letak', label: 'Kalimat letak desa (di atas peta)', tipe: 'panjang', batas: 200 },
      { k: 'sejarah', label: 'Sejarah', tipe: 'panjang', batas: 8000, bantuan: 'Kosongkan satu baris untuk membuat paragraf baru.' },
      { k: 'penduduk.total', label: 'Jumlah penduduk', tipe: 'angka' },
      { k: 'penduduk.laki', label: 'Laki-laki', tipe: 'angka' },
      { k: 'penduduk.perempuan', label: 'Perempuan', tipe: 'angka' },
      { k: 'penduduk.kk', label: 'Kepala keluarga', tipe: 'angka' },
      { k: 'penduduk.per', label: 'Data penduduk per', tipe: 'teks', batas: 40, contoh: 'Januari 2025' },
      { k: 'dusun', label: 'Penduduk per dusun', tipe: 'dusun', bantuan: 'Nama dusun tidak bisa diubah karena terhubung ke denah.' },
      { k: 'batas', label: 'Batas desa', tipe: 'baris', kolom: ['Arah', 'Berbatasan dengan'] },
      { k: 'jarak', label: 'Jarak dan ketinggian', tipe: 'baris', kolom: ['Keterangan', 'Nilai'] },
      { k: 'fasilitas', label: 'Fasilitas', tipe: 'baris', kolom: ['Fasilitas', 'Jumlah'] },
    ],
  },
  pemerintah: {
    nama: 'Pemerintah Desa', satu: 'pemerintah desa', judul: '', tunggal: true, kosong: {},
    bidang: [
      { k: 'perangkat', label: 'Perangkat desa', tipe: 'baris', kolom: ['Nama', 'Jabatan'], berfoto: true, bantuan: 'Foto boleh dikosongkan. Yang tampil jadi inisial nama.' },
      { k: 'kadus', label: 'Kepala dusun', tipe: 'baris', kolom: ['Dusun', 'Nama kepala dusun'], tetap: true, bantuan: 'Kalau dikosongkan, tertulis "dalam proses penjaringan".' },
      { k: 'bpd', label: 'Badan Permusyawaratan Desa', tipe: 'baris', kolom: ['Nama', 'Jabatan'] },
      { k: 'kades', label: 'Kepala desa dari masa ke masa', tipe: 'baris', kolom: ['Nama', 'Masa jabatan'] },
    ],
  },
  kontak: {
    nama: 'Kontak', satu: 'kontak', judul: '', tunggal: true, kosong: {},
    bidang: [
      { k: 'alamat', label: 'Alamat kantor desa', tipe: 'panjang', batas: 300 },
      { k: 'jam', label: 'Jam pelayanan', tipe: 'panjang', batas: 200, contoh: 'Senin sampai Jumat, 08.00 sampai 15.00 WIB' },
      { k: 'telepon', label: 'Telepon', tipe: 'teks', ketik: 'tel', batas: 30 },
      { k: 'whatsapp', label: 'WhatsApp', tipe: 'teks', ketik: 'tel', batas: 20, contoh: '081234567890' },
      { k: 'email', label: 'Email', tipe: 'teks', ketik: 'email', batas: 100 },
      { k: 'maps', label: 'Tautan Google Maps kantor desa', tipe: 'teks', ketik: 'url', batas: 500, bantuan: 'Di Google Maps, buka kantor desa, klik Bagikan, lalu Salin link.' },
    ],
  },
};

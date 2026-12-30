/**
 * Halaman Posting Desa Padang Ratu.
 * Dipasang di akun Google DESA. Langkah pemasangan ada di README.md.
 */
var KOLOM = {
  Berita: ['id', 'slug', 'judul', 'tanggal', 'isi', 'foto', 'slide', 'status', 'diubah', 'oleh'],
  UMKM: ['id', 'slug', 'nama', 'pemilik', 'kategori', 'deskripsi', 'harga', 'wa', 'foto', 'status', 'diubah', 'oleh']
};
var KATEGORI = ['Makanan & minuman', 'Hasil kebun', 'Kerajinan', 'Jasa', 'Lainnya'];

/** Jalankan SEKALI dari editor memakai akun desa. */
function siapkan() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('SHEET_ID')) { Logger.log('Sudah pernah disiapkan.'); return; }
  var ss = SpreadsheetApp.create('Konten Situs Desa Padang Ratu');
  Object.keys(KOLOM).forEach(function (n) { buatTab_(ss, n, KOLOM[n]); });
  var info = buatTab_(ss, 'Info Desa', ['kunci', 'isi']);
  info.getRange(2, 1, 6, 1).setValues([['alamat'], ['jam'], ['telepon'], ['whatsapp'], ['email'], ['maps']]);
  var admin = buatTab_(ss, 'Admin', ['email', 'nama']);
  admin.getRange(2, 1, 1, 2).setValues([[Session.getEffectiveUser().getEmail(), 'Akun desa']]);
  ss.getSheets().forEach(function (s) { if (s.getLastRow() === 0) ss.deleteSheet(s); });
  var folder = DriveApp.createFolder('Foto Situs Desa Padang Ratu');
  p.setProperties({ SHEET_ID: ss.getId(), FOLDER_ID: folder.getId(), KUNCI: Utilities.getUuid() + Utilities.getUuid(), HOOK: '', SITUS: '' });
  Logger.log('Sheet: ' + ss.getUrl() + '\nFolder foto: ' + folder.getUrl() + '\nKUNCI ada di Project Settings > Script properties.');
}
function buatTab_(ss, nama, kolom) {
  var s = ss.insertSheet(nama);
  s.getRange(1, 1, s.getMaxRows(), kolom.length).setNumberFormat('@');
  s.getRange(1, 1, 1, kolom.length).setValues([kolom]).setFontWeight('bold');
  s.setFrozenRows(1);
  return s;
}

/* ---------- Halaman untuk admin ---------- */
function doGet() {
  if (!emailAdmin_()) {
    return ContentService.createTextOutput('Akun ini belum terdaftar sebagai admin situs desa. Masuk dengan akun yang terdaftar, atau minta pemegang akun desa menambahkan emailmu.');
  }
  return HtmlService.createHtmlOutputFromFile('Halaman').setTitle('Halaman Posting Desa Padang Ratu')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function emailAdmin_() {
  try {
    var email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
    if (!email) return '';
    var ada = baris_('Admin').some(function (r) { return String(r.email).trim().toLowerCase() === email; });
    return ada ? email : '';
  } catch (e) { return ''; }
}
// Setiap fungsi yang bisa dipanggil dari halaman WAJIB memanggil ini lebih dulu.
function wajibAdmin_() {
  var e = emailAdmin_();
  if (!e) throw new Error('Akun ini tidak berhak.');
  return e;
}

function muat() {
  var email = wajibAdmin_();
  var urut = function (a, b) { return String(b.tanggal || b.diubah).localeCompare(String(a.tanggal || a.diubah)); };
  return JSON.stringify({ email: email, hariIni: hariIni_(), kategori: KATEGORI, berita: baris_('Berita').sort(urut), umkm: baris_('UMKM').sort(urut) });
}

function unggahFoto(base64) {
  wajibAdmin_();
  if (typeof base64 !== 'string' || base64.length > 5e6) throw new Error('Foto terlalu besar.');
  var b = Utilities.base64Decode(base64);
  if ((b[0] & 255) !== 255 || (b[1] & 255) !== 216) throw new Error('Berkas ini bukan foto JPG.');
  var f = DriveApp.getFolderById(prop_('FOLDER_ID')).createFile(Utilities.newBlob(b, 'image/jpeg', Utilities.getUuid() + '.jpg'));
  return f.getId();
}

function simpanBerita(d) {
  var email = wajibAdmin_();
  var isi = {
    judul: wajib_(d.judul, 'Judul', 140), isi: wajib_(d.isi, 'Cerita', 20000),
    tanggal: d.pilihan === 'hari-ini' ? hariIni_() : cekTanggal_(d.tanggal), // dikunci di Sheets saat disimpan
    foto: cekFoto_(d.foto), slide: d.slide ? 'ya' : '', status: d.status === 'Tayang' ? 'Tayang' : 'Draf'
  };
  if (isi.slide && !isi.foto) throw new Error('Berita di slide Beranda perlu foto.');
  return simpan_('Berita', d.id, isi, isi.judul, email);
}
function simpanUmkm(d) {
  var email = wajibAdmin_();
  var wa = String(d.wa || '').replace(/\D/g, '');
  if (wa && !/^(0|62)8\d{7,12}$/.test(wa)) throw new Error('Nomor WhatsApp salah. Contoh: 081234567890.');
  var isi = {
    nama: wajib_(d.nama, 'Nama produk', 100), pemilik: teks_(d.pemilik, 80),
    kategori: KATEGORI.indexOf(d.kategori) >= 0 ? d.kategori : 'Lainnya', deskripsi: wajib_(d.deskripsi, 'Deskripsi', 3000),
    harga: teks_(d.harga, 60), wa: wa, foto: cekFoto_(d.foto), status: d.status === 'Tayang' ? 'Tayang' : 'Draf'
  };
  return simpan_('UMKM', d.id, isi, isi.nama, email);
}
function ubahStatus(tab, id, status) {
  var email = wajibAdmin_();
  if (!KOLOM[tab]) throw new Error('Jenis tidak dikenal.');
  return simpan_(tab, id, { status: status === 'Tayang' ? 'Tayang' : 'Draf' }, '', email);
}

function terbitkan() {
  wajibAdmin_();
  var hook = prop_('HOOK');
  if (!/^https:\/\/api\.cloudflare\.com\//.test(hook || '')) throw new Error('Alamat penerbitan (HOOK) belum dipasang.');
  var kunci = LockService.getScriptLock();
  kunci.waitLock(10000);
  try {
    var c = CacheService.getScriptCache();
    if (c.get('baru')) throw new Error('Baru saja diterbitkan. Tunggu satu menit.');
    var mulai = Date.now();
    var r = UrlFetchApp.fetch(hook, { method: 'post', muteHttpExceptions: true });
    if (r.getResponseCode() >= 300) throw new Error('Gagal menerbitkan (kode ' + r.getResponseCode() + '). Coba lagi.');
    c.put('baru', '1', 60);
    return mulai;
  } finally { kunci.releaseLock(); }
}
function sudahTayang(sejak) {
  wajibAdmin_();
  var situs = prop_('SITUS');
  if (!/^https:\/\//.test(situs || '')) return null;
  try {
    var r = UrlFetchApp.fetch(situs.replace(/\/$/, '') + '/status.json', { muteHttpExceptions: true });
    return r.getResponseCode() === 200 && JSON.parse(r.getContentText()).dibangun > Number(sejak);
  } catch (e) { return false; }
}

/* ---------- Pintu data untuk proses pembangunan situs ---------- */
function doPost(e) {
  var j;
  try { j = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, pesan: 'permintaan salah' }); }
  if (!samaRahasia_(j.kunci, prop_('KUNCI'))) return json_({ ok: false, pesan: 'kunci salah' });
  var berita = baris_('Berita').filter(tayang_), umkm = baris_('UMKM').filter(tayang_);
  if (j.aksi === 'foto') {
    var boleh = berita.concat(umkm).some(function (r) { return pisah_(r.foto).indexOf(j.id) >= 0; });
    if (!boleh) return json_({ ok: false, pesan: 'foto tidak dikenal' });
    return json_({ ok: true, base64: Utilities.base64Encode(DriveApp.getFileById(j.id).getBlob().getBytes()) });
  }
  if (j.aksi !== 'data') return json_({ ok: false, pesan: 'aksi tidak dikenal' });
  var info = {};
  baris_('Info Desa').forEach(function (r) { if (r.kunci) info[r.kunci] = r.isi; });
  return json_({
    ok: true, info: info,
    berita: berita.map(function (r) { return { slug: r.slug, judul: r.judul, tanggal: r.tanggal, isi: r.isi, foto: pisah_(r.foto), slide: r.slide === 'ya' }; }),
    umkm: umkm.map(function (r) { return { slug: r.slug, nama: r.nama, pemilik: r.pemilik, kategori: r.kategori, deskripsi: r.deskripsi, harga: r.harga, wa: r.wa, foto: pisah_(r.foto) }; })
  });
}
function samaRahasia_(a, b) {
  if (typeof a !== 'string' || !b) return false;
  var h = function (s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)); };
  return h(a) === h(b);
}

/* ---------- Pembantu ---------- */
function prop_(n) { return PropertiesService.getScriptProperties().getProperty(n); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function tayang_(r) { return r.status === 'Tayang'; }
function pisah_(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
function hariIni_() { return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'); }
function teks_(v, n) { return String(v == null ? '' : v).trim().slice(0, n); }
function wajib_(v, nama, n) { var t = teks_(v, n); if (!t) throw new Error(nama + ' wajib diisi.'); return t; }
function cekTanggal_(t) {
  t = String(t || '');
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  var d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  if (!m || d.toISOString().slice(0, 10) !== t) throw new Error('Pilih tanggal kegiatannya dulu.');
  if (t > hariIni_()) throw new Error('Tanggal tidak boleh di masa depan. Cek lagi tahunnya.');
  return t;
}
function cekFoto_(a) {
  var ids = (Array.isArray(a) ? a : []).slice(0, 6), folder = prop_('FOLDER_ID');
  ids.forEach(function (id) {
    if (!/^[\w-]{10,100}$/.test(id)) throw new Error('Foto tidak dikenal.');
    var induk = DriveApp.getFileById(id).getParents(), cocok = false;
    while (induk.hasNext()) if (induk.next().getId() === folder) cocok = true;
    if (!cocok) throw new Error('Foto harus diunggah lewat halaman ini.');
  });
  return ids.join(',');
}
function tab_(n) { return SpreadsheetApp.openById(prop_('SHEET_ID')).getSheetByName(n); }
function baris_(n) {
  var v = tab_(n).getDataRange().getValues(), k = v.shift();
  return v.filter(function (r) { return r.some(String); }).map(function (r) {
    var o = {};
    k.forEach(function (nama, i) { o[nama] = r[i] instanceof Date ? Utilities.formatDate(r[i], 'Asia/Jakarta', 'yyyy-MM-dd') : String(r[i]).trim(); });
    return o;
  });
}
function simpan_(tab, id, isi, judul, email) {
  var kunci = LockService.getScriptLock();
  kunci.waitLock(15000);
  try {
    var s = tab_(tab), v = s.getDataRange().getValues(), k = v[0], no = -1, i;
    if (id) {
      for (i = 1; i < v.length; i++) if (String(v[i][k.indexOf('id')]) === String(id)) no = i;
      if (no < 0) throw new Error('Data tidak ditemukan. Muat ulang halaman ini.');
    } else {
      id = Utilities.getUuid().slice(0, 8);
      isi.id = id;
      // Alamat halaman dibuat sekali dan tidak ikut berubah saat judul diedit
      var dasar = judul.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '');
      isi.slug = (dasar ? dasar + '-' : '') + id.slice(0, 4);
    }
    isi.diubah = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm');
    isi.oleh = email;
    var lama = no < 0 ? [] : v[no];
    var baru = k.map(function (nama, x) {
      var t = nama in isi ? isi[nama] : lama[x] instanceof Date ? Utilities.formatDate(lama[x], 'Asia/Jakarta', 'yyyy-MM-dd') : String(lama[x] == null ? '' : lama[x]);
      return /^[=+\-@]/.test(t) ? ' ' + t : t; // cegah teks dibaca sebagai rumus
    });
    s.getRange(no < 0 ? s.getLastRow() + 1 : no + 1, 1, 1, k.length).setNumberFormat('@').setValues([baru]);
    return id;
  } finally { kunci.releaseLock(); }
}

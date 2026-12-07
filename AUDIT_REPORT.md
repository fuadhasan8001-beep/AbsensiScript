# Laporan Audit Proyek Absensi

**Tanggal:** 29 November 2026  
**Cakupan:** source Google Apps Script, UI HTML/JavaScript, konfigurasi deployment, dan alur data. Audit statis; akses live Firebase dan spreadsheet tidak tersedia.

## Ringkasan

| Prioritas | Temuan terbuka |
|---|---:|
| Tinggi | 3 |
| Sedang | 8 |
| Rendah | 1 |

Deployment yang terlihat melalui `clasp` adalah versi **28**. Pemeriksaan sintaks berhasil untuk 25 file JavaScript server dan browser. Tidak ada test suite atau akses database/Firebase untuk uji integrasi, jadi kelulusan sintaks bukan bukti bahwa login, penulisan Sheets, atau absensi live berhasil.

Perbaikan yang sudah terlihat dibanding audit sebelumnya: Admin Kecamatan dibatasi ke kecamatannya saat menyimpan kantor; email pegawai yang sudah tertaut tidak dapat diganti lewat form pegawai; keputusan tugas hanya berlaku untuk pengajuan pending dan pengaju tidak dapat menyetujui sendiri; frontend mencoba refresh token sebelum mengeluarkan pengguna.

## Temuan prioritas tinggi

### H-01 — Satu-satunya Super Admin dapat diturunkan role-nya

- **Lokasi:** `UserService.gs`, `userSave()`; formulir akun di `Scripts.html`, `userModal()`.
- Backend menolak `SUPER_ADMIN` sebagai role baru, tetapi tidak menolak perubahan role pada record yang sudah ber-role Super Admin. Form edit tidak memiliki opsi Super Admin; menyimpan form dapat memilih Pegawai sebagai nilai pertama.
- Jika hanya ada satu Super Admin, perubahan ini menghilangkan akses ke persetujuan, akun, dan pengaturan sistem.
- **Perbaikan:** tolak perubahan dan penonaktifan Super Admin lewat `userSave`; buat jalur khusus dengan konfirmasi dan pemeriksaan bahwa Super Admin lain tetap aktif.

### H-02 — Perhitungan keterlambatan memakai jam lokal runtime, bukan zona waktu aplikasi

- **Lokasi:** `AttendanceService.gs`, `punch()`; `appsscript.json` baris 2; zona aplikasi di `Config.gs` baris 1.
- Jadwal dan tanggal menggunakan `Asia/Jakarta`, tetapi dasar keterlambatan dibangun dengan `Date.setHours()` tanpa zona eksplisit. Project Apps Script saat ini memakai `America/New_York`.
- Menit terlambat berisiko salah hitung terhadap jam kerja WIB, sehingga dashboard dan laporan keterlambatan tidak dapat dipercaya sebelum runtime diverifikasi.
- **Perbaikan:** samakan zona waktu project dan aplikasi, atau hitung selisih memakai waktu yang dibentuk eksplisit di `APP.TZ`; uji jam check-in pada batas jadwal di project staging.

### H-03 — Absensi tetap dibolehkan jika jadwal kantor belum tersedia

- **Lokasi:** `AttendanceService.gs`, `punch()`; `ScheduleService.gs`, `forOffice()`.
- Pengecekan hari dan jendela check-in/out hanya berjalan dalam blok `if (schedule)`. Jika jadwal aktif tidak ditemukan, absensi tetap diproses tanpa batas hari/jam. Data pada `HOLIDAYS` juga belum diperiksa saat absensi.
- Kantor yang belum dikonfigurasi dapat menerima absensi pada hari libur atau waktu yang tidak semestinya.
- **Perbaikan:** putuskan kebijakan jadwal dan hari libur; tolak absensi tanpa jadwal aktif atau tentukan fallback resmi, kemudian terapkan kalender libur di backend.

## Temuan prioritas sedang

### M-01 — Koreksi absensi dapat menyimpan waktu yang tidak konsisten

- **Lokasi:** `AttendanceService.gs`, `correction()` dan `correctionDecision()`.
- Timestamp usulan tidak divalidasi urutan check-in/check-out, format, atau keterkaitannya dengan tanggal absensi. Saat disetujui, `date` dan `lateMinutes` tidak dihitung ulang.
- **Dampak:** tanggal laporan, waktu checkout, dan indikator terlambat dapat bertentangan. Validasi harus dilakukan saat pengajuan dan persetujuan, lalu hitung ulang field turunan.

### M-02 — Laporan kantor/wilayah dapat kehilangan absensi dari penugasan

- **Lokasi:** `ReportService.gs`, `get()`.
- Daftar pegawai lebih dahulu difilter menurut kantor utama. Setelah itu baris absensi difilter menurut kantor absensi. Pegawai yang absen di kantor tugas dapat terbuang sebelum baris absensinya dipilih.
- **Dampak:** rekap kantor tugas tidak mencerminkan kehadiran yang sudah tercatat. Filter laporan perlu memakai cakupan attendance record dan penugasan, bukan hanya kantor utama pegawai.

### M-03 — Jadwal ganda dan cache kantor lama belum ditangani

- **Lokasi:** `ScheduleService.gs`, `save()` baris 23–52 dan `forOffice()` baris 10–17.
- Validasi format waktu/hari sudah ditambahkan, tetapi penyimpanan masih memungkinkan beberapa jadwal aktif untuk satu kantor; `forOffice()` memakai jadwal aktif pertama. Saat jadwal dipindah dari kantor A ke B, hanya cache kantor B yang dihapus, sehingga cache A dapat tetap berlaku sampai TTL berakhir.
- **Perbaikan:** tegakkan satu jadwal aktif per kantor dan hapus cache untuk kantor lama dan baru saat jadwal dipindahkan.

### M-04 — Header sheet lama tidak divalidasi dan ID database memiliki fallback tetap

- **Lokasi:** `Database.gs`; `Config.gs` baris 3.
- Jika `DATABASE_SPREADSHEET_ID` tidak ada, aplikasi otomatis memakai ID spreadsheet yang tertanam di source. `DB.sheet()` membuat tab yang hilang, tetapi tidak memeriksa kesesuaian header tab yang sudah ada.
- **Dampak:** project staging atau salinan dapat menulis ke spreadsheet yang salah; header lama dapat membuat pembacaan/pembaruan kolom salah tanpa peringatan.
- **Perbaikan:** wajibkan ID database eksplisit per deployment dan validasi header sebelum membaca atau menulis. Verifikasi nilai Script Properties pada project live.

### M-05 — Operasi lintas sheet tidak atomik dan beberapa operasi tidak dikunci

- **Lokasi:** `EmployeeService.gs`, `UserService.gs`, `RegistrationService.gs`, `Database.gs`.
- Pembuatan profil, pembaruan akun, perubahan status, audit, dan status persetujuan adalah beberapa penulisan terpisah. Kunci dipakai pada absensi/registrasi, tetapi belum konsisten pada pengubahan pegawai dan akun; tabel juga tidak menegakkan ID/email unik.
- **Dampak:** timeout atau permintaan bersamaan dapat meninggalkan profil, akun, atau status pendaftaran yang tidak sinkron/duplikat.
- **Perbaikan:** terapkan kunci dan pengecekan unik pada alur kritis; siapkan rekonsiliasi untuk kegagalan setelah sebagian penulisan berhasil.

### M-06 — Fungsi maintenance masih merupakan fungsi server publik dengan guard yang bergantung konfigurasi

- **Lokasi:** `Code.gs`, `initializeDatabase()`, `inspectDatabase()`, `createFirstSuperAdmin()`, `resetEmployeeAdminData()`, dan `assertProjectOwner_()`.
- Fungsi tanpa akhiran `_` dapat dipanggil dari `google.script.run`; guard saat ini hanya membandingkan email pengguna aktif dengan pengguna efektif, bukan membandingkan ke identitas pemilik yang diizinkan. Deployment saat ini dikonfigurasi `USER_DEPLOYING`, yang mengurangi risiko untuk pengguna biasa, tetapi perubahan mode deployment dapat melemahkan batas ini. Komentar bahwa fungsi reset tidak tersedia di API web tidak sesuai dengan bentuk nama fungsinya.
- **Perbaikan:** buat fungsi maintenance privat untuk pemanggilan browser dan cek email pemilik terhadap allowlist konfigurasi yang eksplisit. Uji pemanggilan langsung anonim dan dari akun biasa.

### M-07 — Pembacaan seluruh sheet berulang berisiko lambat saat data tumbuh

- **Lokasi:** `Database.gs`, `DB.rows()`; `AttendanceService.gs`; `ReportService.gs`; `EmployeeService.gs`.
- Banyak endpoint membaca seluruh tabel lalu memfilter di memori; histori hanya dipotong setelah seluruh sheet dibaca. Belum ada paging atau hasil uji beban.
- **Dampak:** risiko timeout/kuota dan pemuatan lambat meningkat bersama jumlah pegawai dan histori.
- **Perbaikan:** baca setiap sheet sekali per request, buat indeks/map di memori, batasi periode dan jumlah hasil, lalu ukur dengan data representatif.

### M-08 — Reset akun tidak menghapus identitas Firebase atau histori terkait

- **Lokasi:** `Code.gs`, `resetEmployeeAdminData()` baris 122–167.
- Fungsi reset menghapus record akun non-Super Admin, profil pegawai, dan permintaan pendaftaran dari Sheets, tetapi mempertahankan akun Firebase serta absensi, tugas, dan koreksi historis. Ini sesuai komentar implementasi, tetapi hasilnya bukan penghapusan identitas Firebase atau reset penuh histori; histori menjadi tidak tertaut ke profil pegawai setelah profil dihapus.
- **Perbaikan:** tampilkan ringkasan cakupan dan jumlah data sebelum reset; tentukan kebijakan penghapusan/retensi histori dan identitas Firebase sebelum menjalankan reset. Fungsi ini belum dijalankan dalam audit ini.

## Temuan prioritas rendah

### L-01 — Ekspor CSV belum mencegah formula injection

- **Lokasi:** `Scripts.html`, `csvDownload()`.
- Nilai CSV di-quote, tetapi nilai yang dimulai `=`, `+`, `-`, atau `@` tetap berpotensi dieksekusi sebagai formula oleh spreadsheet.
- **Perbaikan:** netralkan karakter formula untuk ekspor tanpa mengubah nilai di database.

## Batas audit

- Sintaks diperiksa dengan Node.js untuk 25 file JavaScript server/browser; `git diff --check` tidak menemukan whitespace error.
- Tidak ada test suite dalam repository. Tidak dijalankan uji Firebase, Apps Script API, spreadsheet live, role pada endpoint live, perangkat GPS, tampilan browser, atau beban.
- Daftar deployment menunjukkan versi 28 untuk deployment web aktif; akses spreadsheet/Firebase tidak terhubung sehingga isi, izin, Script Properties, provider/domain Firebase, dan data produksi belum dapat diverifikasi.
- GPS browser tetap dapat dipalsukan. Perhitungan jarak server memeriksa nilai kiriman klien, bukan membuktikan bahwa koordinat berasal dari GPS tepercaya.

## Urutan perbaikan yang disarankan

1. Lindungi Super Admin dan fungsi maintenance; verifikasi konfigurasi project/deployment live.
2. Samakan perhitungan waktu dengan WIB dan tentukan kebijakan jadwal/hari libur.
3. Validasi koreksi dan benahi laporan kehadiran kantor tugas.
4. Tegakkan keunikan, kunci, dan penanganan kegagalan multi-sheet.
5. Validasi header/database ID, perbaiki cache jadwal, dan optimalkan pembacaan penuh.
6. Tambahkan pengujian integrasi pada project staging sebelum menganggap sistem siap produksi.

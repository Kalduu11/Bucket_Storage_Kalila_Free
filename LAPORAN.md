# LAPORAN PRAKTIKUM / PROYEK UAS

## Simulasi Bucket Storage Dokumen Akademik

**Nama:** Kalila Aimeealika  
**NIM:** 241011700807  
**Program Studi:** Sistem Informasi S-1  
**Mata Kuliah:** Cloud Computing  
**Tahun Akademik:** 2026/2027

## 1. Latar Belakang dan Tujuan

Dokumen akademik yang tersimpan terpisah menyulitkan pengelolaan dan pencarian. Proyek ini membuat aplikasi web simulasi bucket storage untuk mengelompokkan dokumen mahasiswa, dosen, materi kuliah, administrasi, dan arsip. Administrator dapat mengelola bucket dan folder, mengunggah dokumen, mencari file, mengunduh file, serta menghapus file atau bucket.

## 2. Arsitektur

```mermaid
flowchart LR
  U[Administrator melalui browser] -->|HTTP / HTML CSS JS| W[Node.js Web Server]
  W -->|REST API| A[Bucket dan file API]
  A -->|metadata JSON| M[(metadata.json)]
  A -->|baca tulis berkas| S[(Persistent disk / data storage)]
  W -->|health check| H[/api/health]
```

Frontend berjalan pada browser. Saat lokal, Node.js melayani API; saat deployment gratis, Cloudflare Worker melayani API dan file statis. Metadata bucket dan konten file disimpan dalam tabel D1. Konfigurasi Cloudflare berada di `wrangler.jsonc`.

Alur data: Browser administrator → Cloudflare Worker API → database Cloudflare D1.

## 3. Komponen dan Implementasi

### Bucket dan folder

Saat server pertama dijalankan, aplikasi membuat bucket `bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, dan `bucket-arsip`. Struktur folder awal disesuaikan dengan fungsi setiap bucket dan dapat ditambah dari antarmuka. Penghapusan bucket menghapus metadata, file, dan direktori milik bucket tersebut.

### Unggah dan penyimpanan file

Endpoint unggah menerima multipart form data dengan format PDF, DOCX, XLSX, JPG/JPEG. Backend lokal membatasi ukuran 25 MB per file; versi cloud D1 membatasi ukuran 1,8 MB karena batas BLOB/baris D1 adalah 2 MB. File ditempatkan pada bucket dan folder tujuan, lalu dapat dicari dan diunduh.

### Pencarian

Kolom pencarian mencocokkan kata kunci tanpa membedakan huruf besar/kecil pada nama file, folder, dan bucket. Hasil menampilkan nama, lokasi, ukuran, waktu unggah, serta aksi unduh dan hapus.

### Penyimpanan cloud dan akses publik

Server dapat dijalankan lokal menggunakan Node.js. Untuk deployment publik gratis, Cloudflare Workers Free menyajikan frontend/API dan D1 menyimpan metadata serta konten berkas sebagai BLOB. Batas unggah cloud 1,8 MB per file agar berada di bawah batas 2 MB per row D1. Panduan deploy dan kuota tersedia pada README.

## 4. Data Awal

Lima belas PDF contoh dibuat otomatis, tiga di tiap bucket. Seluruhnya fiktif, diberi label contoh/ilustrasi, dan hanya dimaksudkan untuk menunjukkan struktur serta fungsi pencarian. Unggahan nyata dari administrator diterima sesuai format soal.

## 5. Hasil Pengujian

| Skenario | Hasil yang diharapkan | Status |
|---|---|---|
| Buka halaman setelah server dimulai | Lima bucket standar dan 15 PDF contoh tampil | Jalankan saat demo |
| Cari `Materi_Cloud` | Dokumen contoh materi Cloud Computing terlihat | Jalankan saat demo |
| Unggah file PDF/DOCX/XLSX/JPG | File muncul di bucket dan folder tujuan | Jalankan saat demo |
| Unduh file unggahan | Browser menerima berkas dengan nama aslinya | Jalankan saat demo |
| Hapus file dan bucket uji | File/bucket terhapus dari daftar dan penyimpanan | Jalankan saat demo |
| Endpoint `/api/health` | Respons JSON `{"ok":true}` | Jalankan setelah deploy |

Pengujian API lokal telah dijalankan pada 16 Desember 2026. Pemeriksaan health check menghasilkan `ok: true`; daftar API menunjukkan tepat 5 bucket dan 15 PDF contoh (3 per bucket); pencarian kata kunci `Materi_Cloud` menghasilkan dokumen yang sesuai; unggah, unduh, dan hapus file PDF berhasil; pembuatan dan penghapusan bucket uji berhasil. Screenshot aplikasi menyertai source ZIP: `screenshot-dashboard.png` (dashboard dan bucket), `screenshot-search.png` (hasil pencarian), dan `screenshot-upload.png` (hasil unggah file uji).

Deployment cloud publik belum dijalankan karena perlu login ke akun Cloudflare mahasiswa. Setelah deploy, lengkapi screenshot respons health check dari URL publik untuk pengumpulan akhir.

## 6. Cara Menjalankan dan Deploy

Lokal: instal Node.js versi 18 atau lebih baru, jalankan `npm.cmd start`, lalu buka `http://localhost:3000`. Deploy gratis: login dengan scope terbatas, buat database via `wrangler d1 create --update-config`, lalu deploy Worker. Urutan perintah tersedia di README.

## 7. Kesimpulan

Proyek menghasilkan simulasi bucket storage berbasis web yang memenuhi alur pengelolaan bucket, folder, unggah, pencarian, dan penghapusan file sesuai skenario tugas. Untuk penggunaan institusi sesungguhnya, aplikasi perlu dilengkapi autentikasi, kontrol akses berbasis peran, audit log, serta enkripsi dan kebijakan retensi sebelum menyimpan data pribadi.

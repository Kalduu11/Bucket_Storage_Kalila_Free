# Ruang Arsip - Simulasi Bucket Storage

**Mahasiswa:** Kalila Aimeealika  
**NIM:** 241011700807  
**Mata kuliah:** Cloud Computing - UAS Gasal 2026/2027

Project ini bisa dijalankan lokal dengan Node.js atau di-deploy gratis menggunakan Cloudflare Workers Free + D1. Versi cloud menyimpan metadata dan file di D1. Lima bucket dan 15 PDF contoh dibuat otomatis saat aplikasi dibuka pertama kali.

## Fitur

- Lima bucket dan struktur folder sesuai soal.
- Buat bucket/folder, unggah, cari, unduh, dan hapus dokumen/bucket.
- PDF, DOCX, XLSX, JPG/JPEG; batas unggah cloud 1,8 MB per file.
- Lima belas PDF contoh ilustratif, tiga di setiap bucket.

## Deploy gratis - ikuti urutan ini

Perlu akun Cloudflare dan Node.js. Cara ini memakai D1 yang masuk Workers Free; tidak membuat langganan R2. Free plan punya kuota, jadi jangan setujui upgrade atau aktivasi layanan berbayar.

1. **Kalau layar izin Wrangler yang terbuka masih menampilkan Account & Billing atau DNS & Zones, tekan Cancel.** Di PowerShell pada folder project, jalankan login dengan izin terbatas:

```powershell
.\node_modules\.bin\wrangler.cmd login --scopes account:read user:read workers:write
```

Periksa layar izin baru. Jika masih meminta Account & Billing, DNS & Zones, atau menampilkan permintaan upgrade/biaya, batalkan dan jangan setujui.

2. Setelah login sukses, buat database gratis. Perintah ini juga mengisi ID database ke `wrangler.jsonc` secara otomatis:

```powershell
.\node_modules\.bin\wrangler.cmd d1 create ruang-arsip-kalila --binding DB --update-config
```

3. Deploy website:

```powershell
.\node_modules\.bin\wrangler.cmd deploy
```

Jika ditanya mengaktifkan alamat `workers.dev`, pilih **Yes**. Terminal akan menampilkan alamat publik `https://ruang-arsip-kalila.<subdomain>.workers.dev`. Buka alamat itu. Periksa dengan menambah `/api/health`; hasilnya `{"ok":true}`.

### Batas gratis versi Cloudflare

Workers Free menyediakan sampai 100.000 request per hari. D1 Free menyediakan database hingga 500 MB dan batas maksimum 2 MB untuk satu nilai BLOB/baris; karena itu unggahan dibatasi 1,8 MB per file. Jika kuota tercapai, aplikasi bisa berhenti melayani sebagian permintaan sampai kuota pulih. Jangan pindah ke Workers Paid untuk tugas ini. [Harga Workers dan D1](https://developers.cloudflare.com/workers/platform/pricing/) · [Batas D1](https://developers.cloudflare.com/d1/platform/limits/).

## Keamanan demo

Website demo dapat diakses publik dan belum memakai login. Gunakan file contoh atau data fiktif; jangan mengunggah dokumen mahasiswa/dosen asli.

## Jalankan di komputer

```powershell
npm.cmd start
```

Buka `http://localhost:3000`. Versi lokal memakai Node.js dan folder `data/`, dengan batas file 25 MB.

## Isi project

- `worker.js`, `wrangler.jsonc` - Worker, static website, dan konfigurasi D1.
- `server.js` - backend lokal Node.js.
- `public/` - frontend.
- `LAPORAN.md`, `LAPORAN_D1_GRATIS.pdf` - laporan.
- `screenshot-*.png` - screenshot dashboard, pencarian, dan unggah lokal.

## Pemeriksaan lokal

Jalankan `npm.cmd start`, lalu di terminal kedua jalankan `node scripts/smoke_check.js`.

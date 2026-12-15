const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const STORE_DIR = path.join(DATA_DIR, 'storage');
const META_FILE = path.join(DATA_DIR, 'metadata.json');
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_EXT = new Set(['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg']);
const DEFAULT_BUCKETS = [
  { name: 'bucket-akademik', description: 'Data mahasiswa', folders: ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'] },
  { name: 'bucket-dosen', description: 'Dokumen dosen', folders: ['Data_Dosen', 'RPS', 'Materi_Pengajaran'] },
  { name: 'bucket-materi', description: 'Materi perkuliahan', folders: ['Materi_Kuliah', 'Modul', 'Referensi'] },
  { name: 'bucket-administrasi', description: 'Dokumen administrasi', folders: ['Surat_Menyurat', 'Keuangan', 'Formulir'] },
  { name: 'bucket-arsip', description: 'Arsip akademik', folders: ['Arsip_Akademik', 'Akreditasi', 'Dokumen_Lama'] },
];

const sampleFiles = [
  ['bucket-akademik', 'Data_Mahasiswa', 'Contoh_Data_Mahasiswa.pdf', 'Contoh ilustratif data mahasiswa. Ganti dengan dokumen resmi yang telah mendapat izin.'],
  ['bucket-akademik', 'Data_Nilai', 'Contoh_Rekap_Nilai.pdf', 'Contoh ilustratif rekap nilai akademik.'],
  ['bucket-akademik', 'Kartu_Rencana_Studi', 'Contoh_KRS.pdf', 'Contoh ilustratif kartu rencana studi.'],
  ['bucket-dosen', 'Data_Dosen', 'Contoh_Profil_Dosen.pdf', 'Contoh ilustratif profil dosen.'],
  ['bucket-dosen', 'RPS', 'Contoh_RPS.pdf', 'Contoh ilustratif rencana pembelajaran semester.'],
  ['bucket-dosen', 'Materi_Pengajaran', 'Contoh_Materi_Pengajaran.pdf', 'Contoh ilustratif materi pengajaran.'],
  ['bucket-materi', 'Materi_Kuliah', 'Contoh_Materi_Cloud_Computing.pdf', 'Contoh ilustratif materi kuliah Cloud Computing.'],
  ['bucket-materi', 'Modul', 'Contoh_Modul_Praktikum.pdf', 'Contoh ilustratif modul praktikum.'],
  ['bucket-materi', 'Referensi', 'Contoh_Daftar_Referensi.pdf', 'Contoh ilustratif daftar referensi.'],
  ['bucket-administrasi', 'Surat_Menyurat', 'Contoh_Surat_Pengantar.pdf', 'Contoh ilustratif surat administrasi.'],
  ['bucket-administrasi', 'Keuangan', 'Contoh_Rekap_Anggaran.pdf', 'Contoh ilustratif rekap anggaran.'],
  ['bucket-administrasi', 'Formulir', 'Contoh_Formulir_Akademik.pdf', 'Contoh ilustratif formulir akademik.'],
  ['bucket-arsip', 'Arsip_Akademik', 'Contoh_Berita_Acara.pdf', 'Contoh ilustratif berita acara akademik.'],
  ['bucket-arsip', 'Akreditasi', 'Contoh_Dokumen_Akreditasi.pdf', 'Contoh ilustratif dokumen akreditasi.'],
  ['bucket-arsip', 'Dokumen_Lama', 'Contoh_Arsip_Tahun_Lalu.pdf', 'Contoh ilustratif arsip tahun lalu.'],
];

function escapePdf(value) {
  return value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/[\\()]/g, '\\$&');
}
function samplePdf(title, detail) {
  const lines = [title, 'Simulasi Bucket Storage - Kalila Aimeealika', 'NIM 241011700807', '', detail, '', 'Dokumen ini hanya data contoh untuk demonstrasi aplikasi.'];
  const stream = `BT\n/F1 18 Tf\n54 770 Td\n(${escapePdf(lines[0])}) Tj\n/F1 11 Tf\n0 -32 Td\n(${escapePdf(lines[1])}) Tj\n0 -18 Td\n(${escapePdf(lines[2])}) Tj\n0 -36 Td\n(${escapePdf(lines[4])}) Tj\n0 -42 Td\n(${escapePdf(lines[6])}) Tj\nET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}
function persist(db) { fs.writeFileSync(META_FILE, JSON.stringify(db, null, 2)); }
function ensureData() {
  fs.mkdirSync(STORE_DIR, { recursive: true });
  if (fs.existsSync(META_FILE)) return JSON.parse(fs.readFileSync(META_FILE, 'utf8'));
  const db = { buckets: DEFAULT_BUCKETS.map(b => ({ ...b, createdAt: new Date().toISOString() })), files: [] };
  for (const [bucket, folder, name, detail] of sampleFiles) {
    const id = crypto.randomUUID();
    const dir = path.join(STORE_DIR, bucket, folder);
    fs.mkdirSync(dir, { recursive: true });
    const bytes = samplePdf(name.replace('.pdf', '').replaceAll('_', ' '), detail);
    fs.writeFileSync(path.join(dir, `${id}.pdf`), bytes);
    db.files.push({ id, bucket, folder, name, size: bytes.length, type: 'application/pdf', uploadedAt: new Date().toISOString(), sample: true });
  }
  persist(db);
  return db;
}
let db = ensureData();
const json = (res, status, payload) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(payload)); };
const fail = (res, status, message) => json(res, status, { error: message });
function readBody(req, max = MAX_FILE_SIZE + 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', chunk => { size += chunk.length; if (size > max) { reject(new Error('Ukuran permintaan terlalu besar.')); req.destroy(); } else chunks.push(chunk); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function safePart(s) { return String(s || '').trim().replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/[. ]+$/g, '').slice(0, 100); }
function parseMultipart(buffer, boundary) {
  const marker = Buffer.from(`--${boundary}`); const entries = []; let cursor = buffer.indexOf(marker);
  while (cursor >= 0) {
    cursor += marker.length;
    if (buffer.subarray(cursor, cursor + 2).toString() === '--') break;
    if (buffer.subarray(cursor, cursor + 2).toString() === '\r\n') cursor += 2;
    const headEnd = buffer.indexOf(Buffer.from('\r\n\r\n'), cursor); if (headEnd < 0) break;
    const header = buffer.subarray(cursor, headEnd).toString('utf8');
    const next = buffer.indexOf(marker, headEnd + 4); if (next < 0) break;
    let end = next; if (buffer.subarray(end - 2, end).toString() === '\r\n') end -= 2;
    const disp = header.match(/content-disposition:\s*form-data;([^\r\n]+)/i)?.[1] || '';
    const field = disp.match(/name="([^"]+)"/)?.[1];
    const filename = disp.match(/filename="([^"]*)"/)?.[1];
    const type = header.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim() || 'application/octet-stream';
    if (field) entries.push({ field, filename, type, data: buffer.subarray(headEnd + 4, end) });
    cursor = next;
  }
  return entries;
}
function filePath(file) { return path.join(STORE_DIR, file.bucket, file.folder, `${file.id}${path.extname(file.name).toLowerCase()}`); }
function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/health') return json(res, 200, { ok: true });
  if (url.pathname === '/api/buckets' && req.method === 'GET') {
    return json(res, 200, db.buckets.map(b => ({ ...b, fileCount: db.files.filter(f => f.bucket === b.name).length, size: db.files.filter(f => f.bucket === b.name).reduce((n, f) => n + f.size, 0) })));
  }
  if (url.pathname === '/api/files' && req.method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().toLocaleLowerCase();
    const bucket = url.searchParams.get('bucket') || '';
    const files = db.files.filter(f => (!bucket || f.bucket === bucket) && (!q || `${f.name} ${f.folder} ${f.bucket}`.toLocaleLowerCase().includes(q))).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    return json(res, 200, files);
  }
  if (url.pathname === '/api/buckets' && req.method === 'POST') return readBody(req).then(body => {
    let payload; try { payload = JSON.parse(body.toString()); } catch { return fail(res, 400, 'Data JSON tidak valid.'); }
    const name = safePart(payload.name).toLowerCase().replace(/\s+/g, '-');
    if (!/^bucket-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(name)) return fail(res, 400, 'Nama bucket harus diawali bucket- dan hanya berisi huruf, angka, atau tanda hubung.');
    if (db.buckets.some(b => b.name === name)) return fail(res, 409, 'Bucket sudah tersedia.');
    const folders = Array.isArray(payload.folders) ? payload.folders.map(safePart).filter(Boolean) : ['Dokumen'];
    db.buckets.push({ name, description: safePart(payload.description) || 'Bucket baru', folders: [...new Set(folders)], createdAt: new Date().toISOString() });
    fs.mkdirSync(path.join(STORE_DIR, name), { recursive: true }); persist(db); return json(res, 201, { ok: true });
  }).catch(e => fail(res, 400, e.message));
  if (url.pathname.startsWith('/api/buckets/') && req.method === 'DELETE') {
    const name = decodeURIComponent(url.pathname.split('/')[3] || '');
    if (!db.buckets.some(b => b.name === name)) return fail(res, 404, 'Bucket tidak ditemukan.');
    db.files.filter(f => f.bucket === name).forEach(f => { try { fs.unlinkSync(filePath(f)); } catch {} });
    db.files = db.files.filter(f => f.bucket !== name); db.buckets = db.buckets.filter(b => b.name !== name);
    fs.rmSync(path.join(STORE_DIR, name), { recursive: true, force: true }); persist(db); return json(res, 200, { ok: true });
  }
  if (url.pathname.match(/^\/api\/buckets\/[^/]+\/folders$/) && req.method === 'POST') return readBody(req).then(body => {
    const name = decodeURIComponent(url.pathname.split('/')[3]); const bucket = db.buckets.find(b => b.name === name);
    if (!bucket) return fail(res, 404, 'Bucket tidak ditemukan.');
    let payload; try { payload = JSON.parse(body.toString()); } catch { return fail(res, 400, 'Data JSON tidak valid.'); }
    const folder = safePart(payload.name); if (!folder) return fail(res, 400, 'Nama folder wajib diisi.');
    if (!bucket.folders.includes(folder)) bucket.folders.push(folder);
    fs.mkdirSync(path.join(STORE_DIR, name, folder), { recursive: true }); persist(db); return json(res, 201, { ok: true });
  }).catch(e => fail(res, 400, e.message));
  if (url.pathname.match(/^\/api\/buckets\/[^/]+\/upload$/) && req.method === 'POST') return readBody(req).then(body => {
    const bucketName = decodeURIComponent(url.pathname.split('/')[3]); const bucket = db.buckets.find(b => b.name === bucketName);
    if (!bucket) return fail(res, 404, 'Bucket tidak ditemukan.');
    const boundary = req.headers['content-type']?.match(/boundary=(?:"([^"]+)"|([^;]+))/i); if (!boundary) return fail(res, 400, 'Format unggahan tidak valid.');
    const parts = parseMultipart(body, boundary[1] || boundary[2]);
    const folder = safePart(parts.find(p => p.field === 'folder')?.data.toString()) || bucket.folders[0] || 'Dokumen';
    if (!bucket.folders.includes(folder)) return fail(res, 400, 'Folder belum terdaftar di bucket.');
    const files = parts.filter(p => p.field === 'files' && p.filename);
    if (!files.length) return fail(res, 400, 'Pilih setidaknya satu file.');
    const added = [];
    for (const part of files) {
      const name = path.basename(part.filename).replace(/[\x00-\x1f]/g, '').slice(0, 180);
      const ext = path.extname(name).toLowerCase();
      if (!ALLOWED_EXT.has(ext)) return fail(res, 400, `Format ${ext || 'tanpa ekstensi'} tidak didukung.`);
      if (part.data.length > MAX_FILE_SIZE) return fail(res, 413, 'Ukuran setiap file maksimal 25 MB.');
      const id = crypto.randomUUID(); const meta = { id, bucket: bucketName, folder, name, size: part.data.length, type: part.type, uploadedAt: new Date().toISOString() };
      const dir = path.join(STORE_DIR, bucketName, folder); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(filePath(meta), part.data); db.files.push(meta); added.push(meta);
    }
    persist(db); return json(res, 201, { ok: true, files: added });
  }).catch(e => fail(res, 400, e.message));
  const download = url.pathname.match(/^\/api\/files\/([\w-]+)\/download$/);
  if (download && req.method === 'GET') {
    const file = db.files.find(f => f.id === download[1]); if (!file) return fail(res, 404, 'File tidak ditemukan.');
    const full = filePath(file); if (!fs.existsSync(full)) return fail(res, 404, 'Berkas penyimpanan tidak ditemukan.');
    res.writeHead(200, { 'Content-Type': file.type || 'application/octet-stream', 'Content-Length': file.size, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`, 'X-Content-Type-Options': 'nosniff' }); return fs.createReadStream(full).pipe(res);
  }
  const remove = url.pathname.match(/^\/api\/files\/([\w-]+)$/);
  if (remove && req.method === 'DELETE') {
    const file = db.files.find(f => f.id === remove[1]); if (!file) return fail(res, 404, 'File tidak ditemukan.');
    try { fs.unlinkSync(filePath(file)); } catch {} db.files = db.files.filter(f => f.id !== file.id); persist(db); return json(res, 200, { ok: true });
  }
  if (url.pathname.startsWith('/api/')) return fail(res, 404, 'Endpoint tidak ditemukan.');
  const relative = decodeURIComponent(url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
  const full = path.resolve(ROOT, 'public', relative);
  if (!full.startsWith(path.resolve(ROOT, 'public') + path.sep) && full !== path.resolve(ROOT, 'public', 'index.html')) return fail(res, 403, 'Akses ditolak.');
  fs.readFile(full, (error, data) => {
    if (error) return fail(res, 404, 'Halaman tidak ditemukan.');
    const type = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' }[path.extname(full)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' }); res.end(data);
  });
}
http.createServer((req, res) => { Promise.resolve(route(req, res)).catch(err => { if (!res.headersSent) fail(res, 500, 'Terjadi kesalahan pada server.'); console.error(err); }); }).listen(PORT, '0.0.0.0', () => console.log(`Bucket Akademik berjalan di port ${PORT}`));

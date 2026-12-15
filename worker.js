const DEFAULT_BUCKETS = [
  { name: 'bucket-akademik', description: 'Data mahasiswa', folders: ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'] },
  { name: 'bucket-dosen', description: 'Dokumen dosen', folders: ['Data_Dosen', 'RPS', 'Materi_Pengajaran'] },
  { name: 'bucket-materi', description: 'Materi perkuliahan', folders: ['Materi_Kuliah', 'Modul', 'Referensi'] },
  { name: 'bucket-administrasi', description: 'Dokumen administrasi', folders: ['Surat_Menyurat', 'Keuangan', 'Formulir'] },
  { name: 'bucket-arsip', description: 'Arsip akademik', folders: ['Arsip_Akademik', 'Akreditasi', 'Dokumen_Lama'] },
];
const SAMPLES = [
  ['bucket-akademik','Data_Mahasiswa','Contoh_Data_Mahasiswa.pdf','Contoh ilustratif data mahasiswa.'],
  ['bucket-akademik','Data_Nilai','Contoh_Rekap_Nilai.pdf','Contoh ilustratif rekap nilai akademik.'],
  ['bucket-akademik','Kartu_Rencana_Studi','Contoh_KRS.pdf','Contoh ilustratif kartu rencana studi.'],
  ['bucket-dosen','Data_Dosen','Contoh_Profil_Dosen.pdf','Contoh ilustratif profil dosen.'],
  ['bucket-dosen','RPS','Contoh_RPS.pdf','Contoh ilustratif rencana pembelajaran semester.'],
  ['bucket-dosen','Materi_Pengajaran','Contoh_Materi_Pengajaran.pdf','Contoh ilustratif materi pengajaran.'],
  ['bucket-materi','Materi_Kuliah','Contoh_Materi_Cloud_Computing.pdf','Contoh ilustratif materi Cloud Computing.'],
  ['bucket-materi','Modul','Contoh_Modul_Praktikum.pdf','Contoh ilustratif modul praktikum.'],
  ['bucket-materi','Referensi','Contoh_Daftar_Referensi.pdf','Contoh ilustratif daftar referensi.'],
  ['bucket-administrasi','Surat_Menyurat','Contoh_Surat_Pengantar.pdf','Contoh ilustratif surat administrasi.'],
  ['bucket-administrasi','Keuangan','Contoh_Rekap_Anggaran.pdf','Contoh ilustratif rekap anggaran.'],
  ['bucket-administrasi','Formulir','Contoh_Formulir_Akademik.pdf','Contoh ilustratif formulir akademik.'],
  ['bucket-arsip','Arsip_Akademik','Contoh_Berita_Acara.pdf','Contoh ilustratif berita acara akademik.'],
  ['bucket-arsip','Akreditasi','Contoh_Dokumen_Akreditasi.pdf','Contoh ilustratif dokumen akreditasi.'],
  ['bucket-arsip','Dokumen_Lama','Contoh_Arsip_Tahun_Lalu.pdf','Contoh ilustratif arsip tahun lalu.'],
];
const MAX_FILE_SIZE = 1_800_000; // safely below D1's 2 MB per-row limit
const ALLOWED_EXT = new Set(['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg']);
const json = (payload, status = 200) => Response.json(payload, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message, status = 400) => json({ error: message }, status);
const safePart = s => String(s || '').trim().replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/[. ]+$/g, '').slice(0, 100);
const pdfEscape = value => value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/[\\()]/g, '\\$&');
function samplePdf(title, detail) {
  const stream = `BT\n/F1 18 Tf\n54 770 Td\n(${pdfEscape(title.replace('.pdf', '').replaceAll('_', ' '))}) Tj\n/F1 11 Tf\n0 -32 Td\n(Simulasi Bucket Storage - Kalila Aimeealika) Tj\n0 -18 Td\n(NIM 241011700807) Tj\n0 -36 Td\n(${pdfEscape(detail)}) Tj\n0 -42 Td\n(Dokumen contoh untuk demonstrasi aplikasi.) Tj\nET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`];
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  for (let i = 0; i < objects.length; i++) { offsets.push(new TextEncoder().encode(pdf).length); pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = new TextEncoder().encode(pdf).length; pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
async function init(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS buckets (name TEXT PRIMARY KEY, description TEXT NOT NULL, folders TEXT NOT NULL, createdAt TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, bucket TEXT NOT NULL, folder TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, type TEXT NOT NULL, uploadedAt TEXT NOT NULL, sample INTEGER NOT NULL DEFAULT 0, content BLOB NOT NULL)'),
  ]);
  const count = await db.prepare('SELECT COUNT(*) AS total FROM buckets').first('total');
  if (count !== 0) return;
  const now = new Date().toISOString();
  const statements = DEFAULT_BUCKETS.map(b => db.prepare('INSERT OR IGNORE INTO buckets (name, description, folders, createdAt) VALUES (?, ?, ?, ?)').bind(b.name, b.description, JSON.stringify(b.folders), now));
  for (const [bucket, folder, name, detail] of SAMPLES) {
    const id = `sample-${name.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`;
    const bytes = samplePdf(name, detail);
    statements.push(db.prepare('INSERT OR IGNORE INTO files (id,bucket,folder,name,size,type,uploadedAt,sample,content) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,bucket,folder,name,bytes.byteLength,'application/pdf',now,1,bytes));
  }
  await db.batch(statements);
}
const fileMeta = row => ({ id: row.id, bucket: row.bucket, folder: row.folder, name: row.name, size: row.size, type: row.type, uploadedAt: row.uploadedAt, ...(row.sample ? { sample: true } : {}) });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      if (url.pathname === '/api/health') return json({ ok: true });
      await init(env.DB);
      if (url.pathname === '/api/buckets' && request.method === 'GET') {
        const result = await env.DB.prepare('SELECT b.name,b.description,b.folders,b.createdAt,COUNT(f.id) AS fileCount,COALESCE(SUM(f.size),0) AS size FROM buckets b LEFT JOIN files f ON f.bucket=b.name GROUP BY b.name ORDER BY b.name').all();
        return json(result.results.map(b => ({ ...b, folders: JSON.parse(b.folders) })));
      }
      if (url.pathname === '/api/files' && request.method === 'GET') {
        const q = (url.searchParams.get('q') || '').trim().toLocaleLowerCase(); const bucket = url.searchParams.get('bucket') || '';
        const result = await env.DB.prepare("SELECT id,bucket,folder,name,size,type,uploadedAt,sample FROM files WHERE (?='' OR bucket=?) AND (?='' OR lower(name || ' ' || folder || ' ' || bucket) LIKE ?) ORDER BY uploadedAt DESC").bind(bucket,bucket,q,q ? `%${q}%` : '').all();
        return json(result.results.map(fileMeta));
      }
      if (url.pathname === '/api/buckets' && request.method === 'POST') {
        const payload = await request.json().catch(() => null); if (!payload) return fail('Data JSON tidak valid.');
        const name = safePart(payload.name).toLowerCase().replace(/\s+/g, '-');
        if (!/^bucket-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(name)) return fail('Nama bucket harus diawali bucket- dan hanya berisi huruf, angka, atau tanda hubung.');
        const folders = Array.isArray(payload.folders) ? payload.folders.map(safePart).filter(Boolean) : ['Dokumen'];
        try { await env.DB.prepare('INSERT INTO buckets (name,description,folders,createdAt) VALUES (?,?,?,?)').bind(name,safePart(payload.description) || 'Bucket baru',JSON.stringify([...new Set(folders)]),new Date().toISOString()).run(); }
        catch { return fail('Bucket sudah tersedia.', 409); }
        return json({ ok: true }, 201);
      }
      const deleteBucket = url.pathname.match(/^\/api\/buckets\/([^/]+)$/);
      if (deleteBucket && request.method === 'DELETE') {
        const name = decodeURIComponent(deleteBucket[1]);
        const exists = await env.DB.prepare('SELECT name FROM buckets WHERE name=?').bind(name).first(); if (!exists) return fail('Bucket tidak ditemukan.', 404);
        await env.DB.batch([env.DB.prepare('DELETE FROM files WHERE bucket=?').bind(name),env.DB.prepare('DELETE FROM buckets WHERE name=?').bind(name)]);
        return json({ ok: true });
      }
      const folderRoute = url.pathname.match(/^\/api\/buckets\/([^/]+)\/folders$/);
      if (folderRoute && request.method === 'POST') {
        const name = decodeURIComponent(folderRoute[1]); const bucket = await env.DB.prepare('SELECT folders FROM buckets WHERE name=?').bind(name).first(); if (!bucket) return fail('Bucket tidak ditemukan.', 404);
        const payload = await request.json().catch(() => null); if (!payload) return fail('Data JSON tidak valid.');
        const folder = safePart(payload.name); if (!folder) return fail('Nama folder wajib diisi.');
        const folders = JSON.parse(bucket.folders); if (!folders.includes(folder)) folders.push(folder);
        await env.DB.prepare('UPDATE buckets SET folders=? WHERE name=?').bind(JSON.stringify(folders),name).run(); return json({ ok: true }, 201);
      }
      const uploadRoute = url.pathname.match(/^\/api\/buckets\/([^/]+)\/upload$/);
      if (uploadRoute && request.method === 'POST') {
        const bucketName = decodeURIComponent(uploadRoute[1]); const bucket = await env.DB.prepare('SELECT folders FROM buckets WHERE name=?').bind(bucketName).first(); if (!bucket) return fail('Bucket tidak ditemukan.', 404);
        const form = await request.formData(); const folders = JSON.parse(bucket.folders); const folder = safePart(form.get('folder')) || folders[0] || 'Dokumen';
        if (!folders.includes(folder)) return fail('Folder belum terdaftar di bucket.');
        const files = form.getAll('files').filter(f => f instanceof File && f.name); if (!files.length) return fail('Pilih setidaknya satu file.');
        for (const file of files) { const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase(); if (!ALLOWED_EXT.has(ext)) return fail(`Format ${ext || 'tanpa ekstensi'} tidak didukung.`); if (file.size > MAX_FILE_SIZE) return fail('Ukuran file maksimal 1,8 MB pada paket gratis.'); }
        const added = [];
        for (const file of files) {
          const id = crypto.randomUUID(); const name = file.name.split(/[\\/]/).pop().slice(0,180); const bytes = new Uint8Array(await file.arrayBuffer());
          const item = { id, bucket: bucketName, folder, name, size: bytes.byteLength, type: file.type || 'application/octet-stream', uploadedAt: new Date().toISOString() };
          await env.DB.prepare('INSERT INTO files (id,bucket,folder,name,size,type,uploadedAt,sample,content) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,bucketName,folder,name,item.size,item.type,item.uploadedAt,0,bytes).run(); added.push(item);
        }
        return json({ ok: true, files: added }, 201);
      }
      const download = url.pathname.match(/^\/api\/files\/([\w-]+)\/download$/);
      if (download && request.method === 'GET') {
        const item = await env.DB.prepare('SELECT name,size,type,content FROM files WHERE id=?').bind(download[1]).first(); if (!item) return fail('File tidak ditemukan.', 404);
        return new Response(item.content, { headers: { 'Content-Type': item.type, 'Content-Length': String(item.size), 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(item.name)}`, 'X-Content-Type-Options': 'nosniff' } });
      }
      const deleteFile = url.pathname.match(/^\/api\/files\/([\w-]+)$/);
      if (deleteFile && request.method === 'DELETE') {
        const result = await env.DB.prepare('DELETE FROM files WHERE id=?').bind(deleteFile[1]).run(); if (!result.meta.changes) return fail('File tidak ditemukan.', 404); return json({ ok: true });
      }
      return fail('Endpoint tidak ditemukan.', 404);
    } catch (error) {
      console.error(error); return fail('Terjadi kesalahan server. Pastikan binding D1 sudah dibuat.', 500);
    }
  },
};

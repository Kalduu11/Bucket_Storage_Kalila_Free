// Optional end-to-end API check. Start the app first, then run `node scripts/smoke_check.js`.
const base = process.env.APP_URL || 'http://127.0.0.1:3000';
async function request(path, options) {
  const response = await fetch(base + path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${path}: ${body.error || response.status}`);
  return body;
}
(async () => {
  const health = await request('/api/health');
  const buckets = await request('/api/buckets');
  if (buckets.length !== 5 || buckets.some(bucket => bucket.fileCount !== 3)) throw new Error('Expected 5 buckets and 3 sample files in each.');
  const matches = await request('/api/files?q=Materi_Cloud');
  if (!matches.some(file => file.name === 'Contoh_Materi_Cloud_Computing.pdf')) throw new Error('Search did not return the matching sample PDF.');
  const form = new FormData();
  form.append('folder', 'Data_Mahasiswa');
  form.append('files', new Blob(['%PDF-1.4 smoke check'], { type: 'application/pdf' }), 'uji-upload.pdf');
  const uploaded = await request('/api/buckets/bucket-akademik/upload', { method: 'POST', body: form });
  const downloaded = await fetch(`${base}/api/files/${uploaded.files[0].id}/download`);
  if (!downloaded.ok || !(await downloaded.text()).includes('smoke check')) throw new Error('Uploaded file download failed.');
  if (process.env.KEEP_UPLOAD !== '1') await request(`/api/files/${uploaded.files[0].id}`, { method: 'DELETE' });
  await request('/api/buckets', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'bucket-uji', description: 'Uji', folders: ['Dokumen'] }) });
  await request('/api/buckets/bucket-uji', { method: 'DELETE' });
  console.log(JSON.stringify({ health, buckets: buckets.length, sampleFiles: buckets.reduce((n, b) => n + b.fileCount, 0), searchResults: matches.length, uploadDownloadDelete: 'ok', ...(process.env.KEEP_UPLOAD === '1' ? { retainedUploadId: uploaded.files[0].id } : {}), createDeleteBucket: 'ok' }, null, 2));
})().catch(error => { console.error(error.message); process.exit(1); });

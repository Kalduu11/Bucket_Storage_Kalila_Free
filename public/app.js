const $ = (id) => document.getElementById(id);
const state = { buckets: [], files: [], selectedBucket: '', view: 'overview', uploadBucket: '' };
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtSize = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
const fmtDate = s => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(s));
async function api(url, options = {}) {
  const r = await fetch(url, options); const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Permintaan gagal.'); return data;
}
let toastTimer;
function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600); }
async function refresh() { [state.buckets, state.files] = await Promise.all([api('/api/buckets'), api('/api/files')]); render(); }
function render() {
  const selected = state.buckets.find(b => b.name === state.selectedBucket);
  $('bucketCount').textContent = String(state.buckets.length).padStart(2, '0');
  $('bucketSubcount').textContent = `(${String(state.buckets.length).padStart(2, '0')})`;
  $('statBuckets').textContent = String(state.buckets.length).padStart(2, '02');
  $('statFiles').textContent = String(state.files.length).padStart(2, '02');
  $('statSize').textContent = fmtSize(state.files.reduce((sum, f) => sum + f.size, 0));
  $('bucketNav').innerHTML = state.buckets.map(b => `<button class="nav-item ${state.selectedBucket === b.name ? 'active' : ''}" data-bucket="${escapeHtml(b.name)}"><span class="bucket-icon">▧</span>${escapeHtml(b.name.replace('bucket-', ''))}</button>`).join('');
  $('bucketNav').querySelectorAll('[data-bucket]').forEach(el => el.addEventListener('click', () => selectBucket(el.dataset.bucket)));
  $('bucketGrid').innerHTML = state.buckets.map((b, i) => `<article class="bucket-card" data-card-bucket="${escapeHtml(b.name)}"><div class="bucket-card-head"><div class="bucket-mark">${['▧', '▤', '▱', '▦', '◫'][i % 5]}</div><div class="bucket-actions"><span class="folder-count">${b.folders.length} folder</span><button class="delete-bucket" title="Hapus bucket ${escapeHtml(b.name)}" data-delete-bucket="${escapeHtml(b.name)}">×</button></div></div><h3>${escapeHtml(b.name)}</h3><p class="bucket-desc">${escapeHtml(b.description)}</p><div class="bucket-card-foot"><span>${escapeHtml(b.folders.slice(0, 2).join(' · '))}${b.folders.length > 2 ? ' · +' + (b.folders.length - 2) : ''}</span><span class="mini-files">▤ ${b.fileCount} file</span></div></article>`).join('');
  $('bucketGrid').querySelectorAll('[data-card-bucket]').forEach(el => el.addEventListener('click', e => { if (e.target.closest('[data-delete-bucket]')) return; selectBucket(el.dataset.cardBucket); }));
  $('bucketGrid').querySelectorAll('[data-delete-bucket]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); deleteBucket(el.dataset.deleteBucket); }));
  $('createFolder').hidden = !selected;
  $('fileSectionTitle').textContent = state.view === 'files' ? 'Semua dokumen' : selected ? `Dokumen · ${selected.name}` : 'Dokumen terbaru';
  $('crumbCurrent').textContent = state.view === 'files' ? 'Semua file' : selected?.name || 'Ikhtisar';
  $('pageTitle').innerHTML = state.view === 'files' ? 'Seluruh dokumen,<br><em>mudah ditemukan.</em>' : selected ? `${escapeHtml(selected.name)},<br><em>tertata rapi.</em>` : 'Semua tersimpan,<br><em>tertata rapi.</em>';
  $('searchInput').value = $('searchInput').value || '';
  drawFiles();
}
function drawFiles() {
  const q = $('searchInput').value.trim().toLocaleLowerCase();
  const filtered = state.files.filter(f => (!state.selectedBucket || f.bucket === state.selectedBucket) && (!q || `${f.name} ${f.folder} ${f.bucket}`.toLocaleLowerCase().includes(q))).slice(0, 8);
  $('fileRows').innerHTML = filtered.map(f => {
    const ext = f.name.split('.').pop().toLowerCase(); const icon = ext === 'pdf' ? 'PDF' : ['xlsx'].includes(ext) ? 'XLS' : ['docx'].includes(ext) ? 'DOC' : 'IMG';
    return `<tr><td><div class="file-cell"><div class="file-icon ${icon === 'XLS' ? 'xls' : icon === 'DOC' ? 'doc' : ''}">${icon}</div><div><div class="file-name">${escapeHtml(f.name)}</div><div class="file-meta">${f.sample ? 'Dokumen contoh · ' : ''}${escapeHtml(f.folder)}</div></div></div></td><td><span class="location-tag">${escapeHtml(f.bucket)}</span></td><td>${fmtSize(f.size)}</td><td class="file-date">${fmtDate(f.uploadedAt)}</td><td><div class="row-actions"><button class="icon-btn" title="Unduh" data-download="${f.id}">↓</button><button class="icon-btn" title="Hapus file" data-delete-file="${f.id}">×</button></div></td></tr>`;
  }).join('');
  $('emptyFiles').hidden = filtered.length > 0;
  $('fileRows').querySelectorAll('[data-download]').forEach(b => b.onclick = () => { window.location.href = `/api/files/${b.dataset.download}/download`; });
  $('fileRows').querySelectorAll('[data-delete-file]').forEach(b => b.onclick = async () => { if (!confirm('Hapus dokumen ini secara permanen?')) return; try { await api(`/api/files/${b.dataset.deleteFile}`, { method: 'DELETE' }); await refresh(); toast('Dokumen berhasil dihapus.'); } catch (e) { toast(e.message); } });
}
function selectBucket(name) { state.selectedBucket = state.selectedBucket === name ? '' : name; state.view = 'overview'; render(); }
async function deleteBucket(name) { if (!confirm(`Hapus ${name} beserta seluruh file di dalamnya? Tindakan ini tidak dapat dibatalkan.`)) return; try { await api(`/api/buckets/${encodeURIComponent(name)}`, { method: 'DELETE' }); if (state.selectedBucket === name) state.selectedBucket = ''; await refresh(); toast('Bucket dan seluruh isinya berhasil dihapus.'); } catch (e) { toast(e.message); } }
function openBucketModal() { $('modalBackdrop').hidden = false; $('bucketName').focus(); }
function closeModal() { $('modalBackdrop').hidden = true; $('bucketForm').reset(); }
async function makeFolder() { const bucket = state.buckets.find(b => b.name === state.selectedBucket); if (!bucket) return; const name = prompt(`Nama folder baru di ${bucket.name}:`); if (!name?.trim()) return; try { await api(`/api/buckets/${encodeURIComponent(bucket.name)}/folders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); await refresh(); toast('Folder berhasil dibuat.'); } catch (e) { toast(e.message); } }
function startUpload(bucketName = state.selectedBucket) {
  const bucket = state.buckets.find(b => b.name === bucketName);
  if (!bucket) { if (!state.buckets.length) return toast('Buat bucket terlebih dahulu.'); bucketName = prompt(`Pilih bucket:\n${state.buckets.map(b => b.name).join('\n')}`, state.buckets[0].name); }
  const target = state.buckets.find(b => b.name === bucketName); if (!target) return;
  state.uploadBucket = target.name; $('filePicker').value = ''; $('filePicker').click();
}
async function uploadFiles(fileList) {
  const bucket = state.buckets.find(b => b.name === state.uploadBucket); if (!bucket || !fileList.length) return;
  let folder = bucket.folders[0] || 'Dokumen';
  if (bucket.folders.length > 1) { const picked = prompt(`Pilih folder tujuan (ketik persis):\n${bucket.folders.join('\n')}`, folder); if (!picked) return; if (!bucket.folders.includes(picked)) return toast('Nama folder tidak ditemukan di bucket ini.'); folder = picked; }
  const form = new FormData(); form.append('folder', folder); [...fileList].forEach(f => form.append('files', f, f.name));
  try { await api(`/api/buckets/${encodeURIComponent(bucket.name)}/upload`, { method: 'POST', body: form }); await refresh(); toast(`${fileList.length} file berhasil diunggah.`); } catch (e) { toast(e.message); }
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { state.view = b.dataset.view; state.selectedBucket = ''; render(); }));
$('createBucket').addEventListener('click', openBucketModal); $('addBucketSide').addEventListener('click', openBucketModal); $('createFolder').addEventListener('click', makeFolder);
$('modalClose').addEventListener('click', closeModal); $('modalCancel').addEventListener('click', closeModal); $('modalBackdrop').addEventListener('click', e => { if (e.target === $('modalBackdrop')) closeModal(); });
$('bucketForm').addEventListener('submit', async e => { e.preventDefault(); const folders = $('bucketFolders').value.split(',').map(s => s.trim()).filter(Boolean); try { await api('/api/buckets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('bucketName').value, description: $('bucketDescription').value, folders }) }); closeModal(); await refresh(); toast('Bucket berhasil dibuat.'); } catch (err) { toast(err.message); } });
$('quickUpload').addEventListener('click', () => startUpload()); $('filePicker').addEventListener('change', e => uploadFiles(e.target.files)); $('searchInput').addEventListener('input', drawFiles);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) { e.preventDefault(); $('searchInput').focus(); } });
const initialSearch = new URLSearchParams(location.search).get('q');
if (initialSearch) $('searchInput').value = initialSearch;
refresh().catch(e => toast(e.message));

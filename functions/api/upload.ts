/**
 * POST /api/upload — unggah file bukti dukung ke Google Drive (folder sesuai target).
 *     multipart/form-data: file=<File>, target=L01..L29|B<kode>|K1|K21|K22|K23|K3|K4|UMUM
 *     Respons: { ok, file: { id, nama, url, size, folder } } — metadata ditambahkan
 *     ke array bukti entri terkait oleh frontend, lalu disimpan via /api/save seperti biasa.
 *     Opsional: folderId=<id> — unggah ke subfolder bukti (wajib berada di dalam folder target).
 * POST /api/upload (application/json) — { target, nama, parentId? } → buat/pakai subfolder bukti
 *     bernama `nama` di folder target (atau di parentId, yang wajib berada di dalam folder target).
 *     Respons: { ok, folder: { id, nama, url } } — untuk bukti multi-file / unggah folder.
 *     Opsional: fileId — file bukti tunggal yang sudah ada DIPINDAH (bukan dihapus) ke folder baru,
 *     agar baris bukti satu-file bisa ditambah file lain (wajib berada di dalam folder target).
 * DELETE /api/upload — { fileId, target } → pindahkan file/folder bukti ke Sampah Drive (dapat dipulihkan).
 *     Wajib berada di dalam folder target yang boleh diunggah user; folder struktur aplikasi ditolak.
 *
 * Izin diverifikasi di server: LKPT kolaboratif (semua akun masuk), butir/kriteria
 * hanya milik kriteria terkait (atau admin) — konsisten dengan canWrite di _lib.
 */
import rawAcc from '../../src/data/accreditation.json'
import { audit, getSessionUser, JERR, json, type FCtx } from './_lib'
import { GDRIVE } from './gdrive_folders'
import { type GCred, driveFolderUrl, driveViewUrl, ensureFolder, pastikanFolderTarget, isUnderFolder, moveFileToFolder, trashFile, uploadStreamToFolder, uploadToFolder } from './_gdrive'

const INS = (rawAcc as { INS: { kode: string; kriteria: string }[] }).INS

const ID_RE = /^[A-Za-z0-9_-]{10,}$/
const TARGET_RE = /^(L(?:0[1-9]|1[0-9]|2[0-9])|B[A-Za-z0-9]{1,6}|K1|K21|K22|K23|K3|K4|UMUM)$/
const MAX_MB = 100

const KIND: Record<string, string> = {
  ...Object.fromEntries(Object.keys(GDRIVE.lkptBaru).map(k => [k, 'lkpt'])),
  ...Object.fromEntries(Object.entries(GDRIVE.targets).map(([k, v]) => [k, v.kind])),
}

/** Izin upload per target (admin selalu boleh). */
function canUpload(target: string, user: { role: string; kriteria: string }): boolean {
  if (user.role === 'admin') return true
  const kind = KIND[target]
  if (!kind) return false
  if (kind === 'lkpt') return true // LKPT kolaboratif antar kriteria
  if (kind === 'butir') {
    const it = INS.find(x => x.kode === target.slice(1))
    return !!it && it.kriteria === user.kriteria
  }
  if (kind === 'kriteria') return GDRIVE.kriteriaNama[target] === user.kriteria
  return true // umum: akun apa pun yang sudah masuk
}

/** Folder tujuan target (dibuat bila tabel LKPT baru) — atau respons galat siap kirim. */
async function cariFolder(env: GCred, target: string): Promise<{ id: string; name: string } | Response> {
  try {
    return (await pastikanFolderTarget(env, target)) || JERR('Folder Drive tidak ditemukan', 500)
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : 'Gagal menyiapkan folder di Google Drive' }, 502)
  }
}

/** Bersihkan nama folder/file dari klien. */
function bersihNama(v: unknown): string {
  return String(v || '')
    .replace(/[\r\n\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180)
}

/** Buat (atau pakai) subfolder bukti di folder target — untuk bukti berisi banyak file. */
async function buatFolder(ctx: FCtx, user: { username: string; role: string; kriteria: string }): Promise<Response> {
  const b = (await ctx.request.json().catch(() => null)) as
    | { target?: unknown; nama?: unknown; parentId?: unknown; fileId?: unknown }
    | null
  const target = String(b?.target || '')
  const nama = bersihNama(b?.nama)
  const parentId = typeof b?.parentId === 'string' ? b.parentId : ''
  if (!TARGET_RE.test(target)) return JERR('Target folder tidak dikenal', 400)
  if (!nama) return JERR('Nama folder wajib diisi', 400)
  if (parentId && !ID_RE.test(parentId)) return JERR('Folder induk tidak valid', 400)
  const fileId = typeof b?.fileId === 'string' ? b.fileId : ''
  if (fileId && !ID_RE.test(fileId)) return JERR('File tidak valid', 400)
  if (!canUpload(target, user)) {
    await audit(ctx, user.username, 'denied', `upload/${target}`, 'Tanpa izin buat folder')
    return JERR('Anda tidak memiliki izin upload untuk folder ini', 403)
  }
  const env = ctx.env as unknown as GCred
  const tujuan = await cariFolder(env, target)
  if (tujuan instanceof Response) return tujuan
  const dest = tujuan
  try {
    if (parentId && !(await isUnderFolder(env, parentId, dest.id)))
      return JERR('Folder induk bukan bagian dari folder bukti ini', 400)
    if (fileId && !(await isUnderFolder(env, fileId, dest.id)))
      return JERR('File bukan bagian dari folder bukti ini', 400)
    const f = await ensureFolder(env, parentId || dest.id, nama)
    if (fileId) await moveFileToFolder(env, fileId, f.id)
    await audit(ctx, user.username, 'upload', `upload/${target}`, `folder ${nama}${fileId ? ` (+pindah ${fileId})` : ''}`)
    return json({ ok: true, folder: { id: f.id, nama: f.name, url: driveFolderUrl(f.id) } })
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : 'Gagal membuat folder di Google Drive' }, 502)
  }
}

/**
 * Mode streaming (?raw=1) untuk file besar: body = byte file mentah, parameter di query.
 * File dipipakan langsung ke sesi resumable Drive TANPA dibuffer di memori Worker —
 * memori isolate hanya 128 MB dan CPU 10 ms (plan gratis), sehingga membaca seluruh
 * file 100 MB ke memori pasti gagal (error 1102). Dengan streaming, batas efektif
 * hanya batas jaringan Cloudflare (100 MB per request pada plan Free/Pro).
 */
async function unggahStream(
  ctx: FCtx,
  url: URL,
  user: { username: string; role: string; kriteria: string },
): Promise<Response> {
  const target = String(url.searchParams.get('target') || '')
  if (!TARGET_RE.test(target)) return JERR('Target folder tidak dikenal', 400)
  if (!canUpload(target, user)) {
    await audit(ctx, user.username, 'denied', `upload/${target}`, 'Tanpa izin upload (stream)')
    return JERR('Anda tidak memiliki izin upload untuk folder ini', 403)
  }
  const len = Number(ctx.request.headers.get('content-length') || 0)
  if (!Number.isFinite(len) || len <= 0) return JERR('Ukuran file tidak terbaca — coba unggah lagi', 400)
  if (len > MAX_MB * 1024 * 1024) return JERR(`File terlalu besar (maks ${MAX_MB} MB)`, 413)
  if (!ctx.request.body) return JERR('File tidak ditemukan', 400)

  const env = ctx.env as unknown as GCred
  const tujuan = await cariFolder(env, target)
  if (tujuan instanceof Response) return tujuan
  const dest = tujuan
  const folderId = String(url.searchParams.get('folderId') || '')
  if (folderId && !ID_RE.test(folderId)) return JERR('Folder tujuan tidak valid', 400)

  try {
    if (folderId && !(await isUnderFolder(env, folderId, dest.id)))
      return JERR('Folder tujuan bukan bagian dari folder bukti ini', 400)
    // Nama opsional dari klien: nama template checklist / nama file; ekstensi dijaga
    // agar file di Drive tetap terbuka dengan aplikasi pendampingnya.
    const provided = String(url.searchParams.get('nama') || '')
      .replace(/[\r\n]/g, ' ')
      .trim()
      .slice(0, 180)
    const extRaw = url.searchParams.get('ekstensi') || ''
    const ext = /\.[A-Za-z0-9]{1,8}$/.test(extRaw) ? extRaw : ''
    let nama = provided || 'bukti'
    if (provided && ext && !nama.toLowerCase().endsWith(ext.toLowerCase())) nama += ext
    nama = nama.trim().slice(0, 180)
    const mime = ctx.request.headers.get('content-type') || 'application/octet-stream'
    const f = await uploadStreamToFolder(env, folderId || dest.id, nama, mime, ctx.request.body, len)
    await audit(ctx, user.username, 'upload', `upload/${target}`, `${nama} (${len} B, stream)`)
    return json({
      ok: true,
      file: { id: f.id, nama, url: driveViewUrl(f.id), size: len, folder: dest.name },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal unggah ke Google Drive'
    return json({ ok: false, error: msg }, 502)
  }
}

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)
  const url = new URL(ctx.request.url)
  if (url.searchParams.get('raw') === '1') return unggahStream(ctx, url, user)
  if ((ctx.request.headers.get('content-type') || '').includes('application/json')) return buatFolder(ctx, user)

  const form = await ctx.request.formData().catch(() => null)
  if (!form) return JERR('Formulir tidak valid', 400)
  const file = form.get('file')
  const target = String(form.get('target') || '')
  if (!(file instanceof File)) return JERR('File tidak ditemukan', 400)
  if (!TARGET_RE.test(target)) return JERR('Target folder tidak dikenal', 400)

  if (!canUpload(target, user)) {
    await audit(ctx, user.username, 'denied', `upload/${target}`, 'Tanpa izin upload')
    return JERR('Anda tidak memiliki izin upload untuk folder ini', 403)
  }
  if (file.size > MAX_MB * 1024 * 1024) return JERR(`File terlalu besar (maks ${MAX_MB} MB)`, 413)
  if (file.size === 0) return JERR('File kosong', 400)

  const env = ctx.env as unknown as GCred
  const tujuan = await cariFolder(env, target)
  if (tujuan instanceof Response) return tujuan
  const dest = tujuan
  const folderId = String(form.get('folderId') || '')
  if (folderId && !ID_RE.test(folderId)) return JERR('Folder tujuan tidak valid', 400)

  try {
    if (folderId && !(await isUnderFolder(env, folderId, dest.id)))
      return JERR('Folder tujuan bukan bagian dari folder bukti ini', 400)
    const bytes = await file.arrayBuffer()
    // Nama opsional dari klien: nama template checklist / nama yang diketik user.
    // Ekstensi dijaga agar file di Drive tetap terbuka dengan aplikasi pendampingnya.
    const provided = String(form.get('nama') || '')
      .replace(/[\r\n]/g, ' ')
      .trim()
      .slice(0, 180)
    const mext = file.name.match(/\.[A-Za-z0-9]{1,8}$/)
    const ext = mext ? mext[0] : ''
    let nama = provided || (file.name || 'bukti').replace(/[\r\n]/g, ' ').slice(0, 180)
    if (provided && ext && !nama.toLowerCase().endsWith(ext.toLowerCase())) nama += ext
    nama = nama.trim().slice(0, 180)
    const f = await uploadToFolder(env, folderId || dest.id, nama, file.type || 'application/octet-stream', bytes)
    await audit(ctx, user.username, 'upload', `upload/${target}`, `${nama} (${file.size} B)`)
    return json({
      ok: true,
      file: { id: f.id, nama, url: driveViewUrl(f.id), size: file.size, folder: dest.name },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal unggah ke Google Drive'
    return json({ ok: false, error: msg }, 502)
  }
}

export async function onRequestDelete(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)
  const body = (await ctx.request.json().catch(() => null)) as { fileId?: unknown; target?: unknown } | null
  const fileId = typeof body?.fileId === 'string' ? body.fileId : ''
  const target = typeof body?.target === 'string' ? body.target : ''
  if (!fileId || !ID_RE.test(fileId)) return JERR('ID file tidak valid', 400)
  if (!TARGET_RE.test(target)) return JERR('Target folder tidak dikenal', 400)
  if (!canUpload(target, user)) {
    await audit(ctx, user.username, 'denied', `upload/${target}`, `Tanpa izin hapus ${fileId}`)
    return JERR('Anda tidak memiliki izin menghapus di folder ini', 403)
  }
  const env = ctx.env as unknown as GCred
  const tujuan = await cariFolder(env, target)
  if (tujuan instanceof Response) return tujuan
  const dest = tujuan
  // Folder struktur aplikasi (root, folder tabel/butir/kriteria) tidak boleh dibuang.
  const STRUKTUR = new Set([GDRIVE.rootId, GDRIVE.lkptId, dest.id, ...Object.values(GDRIVE.targets).map(t => t.id)])
  if (STRUKTUR.has(fileId)) return JERR('Folder struktur aplikasi tidak dapat dihapus', 400)
  try {
    if (!(await isUnderFolder(env, fileId, dest.id))) {
      await audit(ctx, user.username, 'denied', `upload/${target}`, `Hapus di luar folder ${fileId}`)
      return JERR('File/folder bukan bagian dari folder bukti ini', 400)
    }
    const ok = await trashFile(env, fileId)
    if (!ok) return JERR('Gagal menghapus di Google Drive', 502)
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : 'Gagal menghapus di Google Drive' }, 502)
  }
  await audit(ctx, user.username, 'upload-del', `upload/${target}`, `trash ${fileId}`)
  return json({ ok: true })
}

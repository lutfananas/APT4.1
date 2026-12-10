/**
 * POST /api/upload — unggah file bukti dukung ke Google Drive (folder sesuai target).
 *     multipart/form-data: file=<File>, target=L01|B<kode>|K1|K21|K22|K23|K3|K4|UMUM
 *     Respons: { ok, file: { id, nama, url, size, folder } } — metadata ditambahkan
 *     ke array bukti entri terkait oleh frontend, lalu disimpan via /api/save seperti biasa.
 * DELETE /api/upload — { fileId } → pindahkan file Drive ke tempat sampah.
 *
 * Izin diverifikasi di server: LKPT kolaboratif (semua akun masuk), butir/kriteria
 * hanya milik kriteria terkait (atau admin) — konsisten dengan canWrite di _lib.
 */
import rawAcc from '../../src/data/accreditation.json'
import { audit, getSessionUser, JERR, json, type FCtx } from './_lib'
import { GDRIVE } from './gdrive_folders'
import { driveViewUrl, folderFor, trashFile, uploadToFolder } from './_gdrive'

const INS = (rawAcc as { INS: { kode: string; kriteria: string }[] }).INS

const TARGET_RE = /^(L(?:0[1-9]|1[0-9]|2[0-4])|B[A-Za-z0-9]{1,6}|K1|K21|K22|K23|K3|K4|UMUM)$/
const MAX_MB = 25

const KIND = Object.fromEntries(Object.entries(GDRIVE.targets).map(([k, v]) => [k, v.kind]))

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

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)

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

  const dest = folderFor(target)
  if (!dest) return JERR('Folder Drive tidak ditemukan', 500)

  try {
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
    const f = await uploadToFolder(ctx.env, dest.id, nama, file.type || 'application/octet-stream', bytes)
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
  const body = (await ctx.request.json().catch(() => null)) as { fileId?: unknown } | null
  const fileId = typeof body?.fileId === 'string' ? body.fileId : ''
  if (!fileId || !/^[A-Za-z0-9_-]{20,}$/.test(fileId)) return JERR('ID file tidak valid', 400)
  const ok = await trashFile(ctx.env, fileId)
  if (!ok) return JERR('Gagal menghapus di Google Drive', 502)
  await audit(ctx, user.username, 'upload-del', 'upload', `trash ${fileId}`)
  return json({ ok: true })
}

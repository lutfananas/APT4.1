/**
 * Klien Google Drive API v3 untuk runtime Workers (Web API saja).
 * Kredensial OAuth dibaca dari env Pages (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET /
 * GOOGLE_REFRESH_TOKEN) — TIDAK pernah dikirim ke browser.
 * Access token di-cache per-isolate sampai 5 menit sebelum kedaluwarsa.
 */
import { GDRIVE } from './gdrive_folders'

export type GCred = {
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  GOOGLE_REFRESH_TOKEN?: string
}

let tokCache: { token: string; exp: number } | null = null

export async function getAccessToken(env: GCred): Promise<string> {
  const now = Date.now()
  if (tokCache && tokCache.exp > now + 60_000) return tokCache.token
  const { GOOGLE_CLIENT_ID: cid, GOOGLE_CLIENT_SECRET: cs, GOOGLE_REFRESH_TOKEN: rt } = env
  if (!cid || !cs || !rt) throw new Error('Kredensial Google belum diatur di server (env Pages)')
  const body = new URLSearchParams({
    client_id: cid,
    client_secret: cs,
    refresh_token: rt,
    grant_type: 'refresh_token',
  })
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  const j = (await r.json()) as { access_token?: string; expires_in?: number; error?: string; error_description?: string }
  if (!r.ok || !j.access_token) {
    const desc = j.error_description || j.error || String(r.status)
    // Token mati (invalid_grant: expired/revoked) → pesan yang mengarah ke solusi, bukan teks mentah Google.
    if (j.error === 'invalid_grant' || /expired|revoked/i.test(desc))
      throw new Error(
        'Token Google Drive kedaluwarsa/dicabut — unggah & verifikasi tautan Drive tidak tersedia sementara. ' +
          'Admin: perbarui GOOGLE_REFRESH_TOKEN lewat panduan di /api/gdrive-auth (masuk sebagai admin), lalu tunggu deploy ulang.',
      )
    throw new Error(`OAuth refresh gagal: ${desc}`)
  }
  tokCache = { token: j.access_token, exp: now + (j.expires_in ?? 3600) * 1000 }
  return j.access_token
}

/** ID folder Drive untuk kode target ('L02', 'B22A', 'K21', 'UMUM'). */
export function folderFor(target: string): { id: string; name: string } | null {
  const t = GDRIVE.targets[target]
  return t ? { id: t.id, name: t.name } : null
}

/** Kode target yang foldernya dibuat otomatis (tabel LKPT baru). */
const folderBaru = new Map<string, { id: string; name: string }>()

/** Seperti folderFor, tetapi folder tabel LKPT baru dibuat di dalam folder LKPT bila belum ada. */
export async function pastikanFolderTarget(env: GCred, target: string): Promise<{ id: string; name: string } | null> {
  const tetap = folderFor(target)
  if (tetap) return tetap
  const nama = GDRIVE.lkptBaru[target]
  if (!nama) return null
  const ada = folderBaru.get(target)
  if (ada) return ada
  const f = await ensureFolder(env, GDRIVE.lkptId, nama)
  folderBaru.set(target, f)
  return f
}

export interface DriveFile {
  id: string
  name: string
  webViewLink?: string
  size?: string
}

/**
 * Unggah file ke folder Drive (resumable upload — aman untuk file > 5 MB).
 * body: byte file yang sudah dibaca; mime tipe file.
 */
export async function uploadToFolder(
  env: GCred,
  folderId: string,
  name: string,
  mime: string,
  bytes: ArrayBuffer,
): Promise<DriveFile> {
  const token = await getAccessToken(env)
  const meta = { name, parents: [folderId] }

  const init = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,size&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json; charset=UTF-8',
        'x-upload-content-type': mime || 'application/octet-stream',
        'x-upload-content-length': String(bytes.byteLength),
      },
      body: JSON.stringify(meta),
    },
  )
  if (!init.ok) throw new Error(`Gagal memulai upload Drive: ${init.status} ${await init.text()}`)
  const sessionUrl = init.headers.get('location')
  if (!sessionUrl) throw new Error('Drive tidak mengirim URL sesi upload')

  const up = await fetch(sessionUrl, {
    method: 'PUT',
    headers: { 'content-type': mime || 'application/octet-stream', 'content-length': String(bytes.byteLength) },
    body: bytes,
  })
  const j = (await up.json().catch(() => ({}))) as DriveFile
  if (!up.ok || !j.id) throw new Error(`Upload Drive gagal: ${up.status}`)
  return { id: j.id, name: j.name || name, webViewLink: j.webViewLink, size: j.size }
}

/**
 * Unggah file ke folder Drive dalam mode STREAMING: byte dipipakan langsung dari
 * body permintaan klien ke sesi resumable Drive tanpa dibuffer di memori Worker.
 * Wajib untuk file besar — isolate Worker hanya punya 128 MB memori / 10 ms CPU
 * (plan gratis), sehingga membaca seluruh file ke ArrayBuffer akan gagal di ~50 MB.
 * `length` = ukuran byte yang dijanjikan klien lewat header content-length.
 */
export async function uploadStreamToFolder(
  env: GCred,
  folderId: string,
  name: string,
  mime: string,
  body: ReadableStream<Uint8Array>,
  length: number,
): Promise<DriveFile> {
  const token = await getAccessToken(env)
  const meta = { name, parents: [folderId] }

  const init = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,size&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json; charset=UTF-8',
        'x-upload-content-type': mime || 'application/octet-stream',
        'x-upload-content-length': String(length),
      },
      body: JSON.stringify(meta),
    },
  )
  if (!init.ok) throw new Error(`Gagal memulai upload Drive: ${init.status} ${await init.text()}`)
  const sessionUrl = init.headers.get('location')
  if (!sessionUrl) throw new Error('Drive tidak mengirim URL sesi upload')

  const up = await fetch(sessionUrl, {
    method: 'PUT',
    headers: { 'content-type': mime || 'application/octet-stream', 'content-length': String(length) },
    body,
  })
  const j = (await up.json().catch(() => ({}))) as DriveFile
  if (!up.ok || !j.id) throw new Error(`Upload Drive gagal: ${up.status}`)
  return { id: j.id, name: j.name || name, webViewLink: j.webViewLink, size: j.size || String(length) }
}

/** Pindahkan file Drive ke tempat sampah (dapat dipulihkan). */
export async function trashFile(env: GCred, fileId: string): Promise<boolean> {
  const token = await getAccessToken(env)
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,trashed`,
    {
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    },
  )
  return r.ok
}

/** Buat link pembuka file Drive yang stabil. */
export function driveViewUrl(id: string): string {
  return `https://drive.google.com/file/d/${id}/view?usp=sharing`
}

/** Ekstrak ID file dari URL Drive (file/d/<id>/view atau id=…&usp). */
export function driveIdFromUrl(url: string): string | null {
  const m = url.match(/\/file\/d\/([A-Za-z0-9_-]{20,})\//) || url.match(/[?&]id=([A-Za-z0-9_-]{20,})/)
  return m ? m[1] : null
}

/** Ekstrak ID dari URL Drive/Docs apa pun (file, folder, dokumen Google, ?id=). */
export function driveIdAny(url: string): string | null {
  const m =
    url.match(/\/(?:file|document|spreadsheets|presentation|forms|drawings)\/d\/([A-Za-z0-9_-]{10,})/) ||
    url.match(/\/folders\/([A-Za-z0-9_-]{10,})/) ||
    url.match(/[?&]id=([A-Za-z0-9_-]{10,})/)
  return m ? m[1] : null
}

/** URL mengarah ke Google Drive/Docs? */
export function isDriveUrl(url: string): boolean {
  return /^https?:\/\/(?:drive|docs)\.google\.com\//i.test(url.trim())
}

/**
 * true bila item Drive (file/folder) `id` sama dengan atau berada di dalam folder `ancestorId`,
 * ditelusuri lewat rantai parent memakai akun Drive resmi. Item yang tidak dapat dibaca
 * akun resmi (Drive pribadi orang lain) atau sudah di tempat sampah -> false.
 */
export async function isUnderFolder(env: GCred, id: string, ancestorId: string): Promise<boolean> {
  const token = await getAccessToken(env)
  let cur = id
  for (let depth = 0; depth < 12; depth++) {
    if (cur === ancestorId) return true
    const r = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cur)}?fields=parents,trashed&supportsAllDrives=true`,
      { headers: { authorization: `Bearer ${token}` } },
    )
    if (!r.ok) return false
    const j = (await r.json()) as { parents?: string[]; trashed?: boolean }
    if (j.trashed || !j.parents?.length) return false
    cur = j.parents[0]
  }
  return false
}

/** true bila item Drive berada di dalam folder resmi aplikasi (GDRIVE.rootId). */
export async function isUnderOfficialRoot(env: GCred, id: string): Promise<boolean> {
  return isUnderFolder(env, id, GDRIVE.rootId)
}

/** Buat subfolder `name` di `parentId`, atau pakai yang sudah ada dengan nama sama (idempoten). */
export async function ensureFolder(env: GCred, parentId: string, name: string): Promise<{ id: string; name: string }> {
  const token = await getAccessToken(env)
  const esc = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  const q = `'${parentId}' in parents and name = '${esc}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  const s = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { authorization: `Bearer ${token}` } },
  )
  if (s.ok) {
    const j = (await s.json()) as { files?: { id: string; name: string }[] }
    if (j.files?.[0]) return j.files[0]
  }
  const r = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name&supportsAllDrives=true', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] }),
  })
  if (!r.ok) throw new Error(`Gagal membuat folder Drive: ${r.status}`)
  return (await r.json()) as { id: string; name: string }
}

/** Link pembuka folder Drive. */
export function driveFolderUrl(id: string): string {
  return `https://drive.google.com/drive/folders/${id}?usp=sharing`
}

/**
 * Pindahkan file ke folder lain (ubah parent) — file TIDAK dihapus/disalin, ID dan link lama tetap berlaku.
 */
export async function moveFileToFolder(env: GCred, fileId: string, folderId: string): Promise<void> {
  const token = await getAccessToken(env)
  const g = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents&supportsAllDrives=true`,
    { headers: { authorization: `Bearer ${token}` } },
  )
  if (!g.ok) throw new Error(`File tidak ditemukan di Drive: ${g.status}`)
  const parents = ((await g.json()) as { parents?: string[] }).parents || []
  if (parents.includes(folderId)) return
  const qs = new URLSearchParams({ addParents: folderId, removeParents: parents.join(','), supportsAllDrives: 'true', fields: 'id' })
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${qs}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: '{}',
  })
  if (!r.ok) throw new Error(`Gagal memindahkan file ke folder: ${r.status}`)
}

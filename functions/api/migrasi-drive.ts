/**
 * SEMENTARA — POST /api/migrasi-drive
 * Menyalin bukti yang tersimpan di Drive pribadi user ke Drive resmi aplikasi.
 * Hanya tiga aksi, semuanya non-destruktif (tidak ada hapus / trash / pindah):
 *   { aksi: 'mkdir', parentId, nama }          -> buat folder (atau pakai yang sudah ada, idempoten)
 *   { aksi: 'copy',  fileId, parentId, nama }  -> salin file (lewati bila nama sudah ada di folder tujuan)
 *   { aksi: 'list',  folderId }                -> daftar isi folder (verifikasi)
 * Dilindungi header `x-migrasi-token`: SHA-256-nya harus sama dengan TOKEN_HASH (token asli tidak di repo).
 * Hapus berkas ini setelah migrasi selesai.
 */
import { JERR, json, type FCtx } from './_lib'
import { getAccessToken, type GCred } from './_gdrive'
import { GDRIVE } from './gdrive_folders'

type Env = GCred
const TOKEN_HASH = '8183b5ddde91bb4e35b7955aa880ddf28cfba2a73f92aec4cbb0942de1d0476f'
const ID_RE = /^[A-Za-z0-9_-]{10,}$/
const FOLDER = 'application/vnd.google-apps.folder'
const API = 'https://www.googleapis.com/drive/v3/files'

function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

/** Tujuan hanya boleh folder resmi aplikasi atau turunannya (dicek lewat rantai parent). */
async function underOfficialRoot(token: string, folderId: string): Promise<boolean> {
  let id = folderId
  for (let depth = 0; depth < 10; depth++) {
    if (id === GDRIVE.rootId) return true
    const r = await fetch(`${API}/${encodeURIComponent(id)}?fields=parents&supportsAllDrives=true`, {
      headers: { authorization: `Bearer ${token}` },
    })
    if (!r.ok) return false
    const j = (await r.json()) as { parents?: string[] }
    if (!j.parents?.length) return false
    id = j.parents[0]
  }
  return false
}

async function findChild(token: string, parentId: string, nama: string, folder: boolean) {
  const q = `'${parentId}' in parents and name = '${nama.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' and trashed = false` +
    (folder ? ` and mimeType = '${FOLDER}'` : '')
  const r = await fetch(`${API}?q=${encodeURIComponent(q)}&fields=files(id,name,size)&supportsAllDrives=true&includeItemsFromAllDrives=true`, {
    headers: { authorization: `Bearer ${token}` },
  })
  if (!r.ok) throw new Error(`Cari gagal: ${r.status} ${await r.text()}`)
  const j = (await r.json()) as { files?: { id: string; name: string; size?: string }[] }
  return j.files?.[0] ?? null
}

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  const env = ctx.env as unknown as Env
  const got = ctx.request.headers.get('x-migrasi-token') || ''
  const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(got))
  const hex = [...new Uint8Array(dig)].map(x => x.toString(16).padStart(2, '0')).join('')
  if (got.length < 32 || !sameToken(hex, TOKEN_HASH)) return JERR('Tidak diizinkan', 403)

  const b = (await ctx.request.json().catch(() => null)) as Record<string, unknown> | null
  if (!b) return JERR('Body tidak valid', 400)
  const aksi = String(b.aksi || '')
  const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string) : '')

  try {
    const token = await getAccessToken(env)

    if (aksi === 'list') {
      const folderId = str('folderId')
      if (!ID_RE.test(folderId)) return JERR('folderId tidak valid', 400)
      const q = `'${folderId}' in parents and trashed = false`
      const r = await fetch(`${API}?q=${encodeURIComponent(q)}&pageSize=1000&fields=files(id,name,mimeType,size)&supportsAllDrives=true&includeItemsFromAllDrives=true`, {
        headers: { authorization: `Bearer ${token}` },
      })
      if (!r.ok) return json({ ok: false, error: `${r.status} ${await r.text()}` }, 502)
      return json({ ok: true, ...(await r.json()) })
    }

    const parentId = str('parentId')
    const nama = str('nama').replace(/[\r\n]/g, ' ').trim().slice(0, 200)
    if (!ID_RE.test(parentId) || !nama) return JERR('parentId/nama tidak valid', 400)
    if (!(await underOfficialRoot(token, parentId))) return JERR('Tujuan bukan folder resmi aplikasi', 400)

    if (aksi === 'mkdir') {
      const ada = await findChild(token, parentId, nama, true)
      if (ada) return json({ ok: true, id: ada.id, sudahAda: true })
      const r = await fetch(`${API}?fields=id,name&supportsAllDrives=true`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ name: nama, mimeType: FOLDER, parents: [parentId] }),
      })
      if (!r.ok) return json({ ok: false, error: `${r.status} ${await r.text()}` }, 502)
      const j = (await r.json()) as { id: string }
      return json({ ok: true, id: j.id, sudahAda: false })
    }

    if (aksi === 'copy') {
      const fileId = str('fileId')
      if (!ID_RE.test(fileId)) return JERR('fileId tidak valid', 400)
      const ada = await findChild(token, parentId, nama, false)
      if (ada) return json({ ok: true, id: ada.id, size: ada.size, sudahAda: true })
      const r = await fetch(`${API}/${encodeURIComponent(fileId)}/copy?fields=id,name,size&supportsAllDrives=true`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ name: nama, parents: [parentId] }),
      })
      if (!r.ok) return json({ ok: false, error: `${r.status} ${await r.text()}` }, 502)
      const j = (await r.json()) as { id: string; size?: string }
      return json({ ok: true, id: j.id, size: j.size, sudahAda: false })
    }

    return JERR('Aksi tidak dikenal', 400)
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 502)
  }
}

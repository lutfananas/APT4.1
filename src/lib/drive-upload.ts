/**
 * Helper klien: unggah file bukti ke Google Drive lewat /api/upload
 * (Pages Function sebagai proxy — kredensial OAuth tetap di server).
 * `nama` opsional: nama file di Drive (ekstensi ditambahkan server bila belum ada).
 * `folderId` opsional: subfolder bukti tujuan (server memastikan berada di folder target).
 */
export const MAX_MB = 100

type UpFile = { nama: string; url: string; size?: number; folder?: string }

/**
 * Unggah satu file ke folder target.
 * Memakai mode streaming (body = file mentah + parameter di query): file TIDAK
 * dibuffer di server — byte dipipakan langsung ke sesi upload Drive, sehingga
 * file besar (sampai 100 MB, batas jaringan Cloudflare) tetap aman.
 */
export async function uploadDriveFile(
  file: File,
  target: string,
  nama?: string,
  folderId?: string,
): Promise<{ ok: boolean; error?: string; file?: UpFile }> {
  const qs = new URLSearchParams({ raw: '1', target })
  const nm = (nama && nama.trim()) || file.name
  if (nm) qs.set('nama', nm)
  if (folderId) qs.set('folderId', folderId)
  // Ekstensi asli dikirim terpisah (mode streaming tidak membawa nama file multipart).
  const ext = file.name.match(/\.[A-Za-z0-9]{1,8}$/)?.[0]
  if (ext) qs.set('ekstensi', ext)
  const r = await fetch(`/api/upload?${qs}`, {
    method: 'POST',
    headers: { 'content-type': file.type || 'application/octet-stream' },
    body: file,
  })
  const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; file?: UpFile } | null
  if (r.ok && j?.ok && j.file) return { ok: true, file: j.file }
  return { ok: false, error: j?.error || `Gagal mengunggah (${r.status})` }
}

/**
 * Buat (atau pakai yang sudah ada) subfolder bukti bernama `nama` di folder target / parentId.
 * `fileId` (opsional): file bukti tunggal yang sudah ada dipindah ke folder ini (tidak dihapus).
 */
export async function createDriveFolder(
  target: string,
  nama: string,
  parentId?: string,
  fileId?: string,
): Promise<{ id: string; nama: string; url: string }> {
  const r = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ target, nama, parentId, fileId }),
  })
  const j = (await r.json().catch(() => null)) as
    | { ok?: boolean; error?: string; folder?: { id: string; nama: string; url: string } }
    | null
  if (r.ok && j?.ok && j.folder) return j.folder
  throw new Error(j?.error || `Gagal membuat folder (${r.status})`)
}

/**
 * Buang file/folder bukti ke tempat sampah Google Drive (dapat dipulihkan dari Sampah Drive ±30 hari).
 * Server memastikan item berada di dalam folder bukti `target` dan bukan folder struktur aplikasi.
 */
export async function trashDriveItem(target: string, fileId: string): Promise<{ ok: boolean; error?: string }> {
  const r = await fetch('/api/upload', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fileId, target }),
  }).catch(() => null)
  if (!r) return { ok: false, error: 'Koneksi gagal' }
  const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null
  return r.ok && j?.ok ? { ok: true } : { ok: false, error: j?.error || `Gagal menghapus di Drive (${r.status})` }
}

/** File sistem yang tidak perlu ikut diunggah saat memilih folder. */
export const fileSampah = (f: File) => /^(\.DS_Store|Thumbs\.db|desktop\.ini|\._.*|~\$.*)$/i.test(f.name)

/** ID folder Drive dari URL bukti (…/folders/<id>), selain itu null. */
export const driveFolderId = (u?: string): string | null => u?.match(/\/folders\/([A-Za-z0-9_-]{10,})/)?.[1] || null

/** Path relatif file hasil pilih-folder (webkitRelativePath), '' untuk file biasa. */
const relPath = (f: File) => ((f as File & { webkitRelativePath?: string }).webkitRelativePath || '').trim()

/** Nama folder teratas dari hasil pilih-folder, '' bila file dipilih biasa. */
export function namaFolderPilihan(files: File[]): string {
  const p = files.map(relPath).find(Boolean)
  return p ? p.split('/')[0] : ''
}

export interface HasilBukti {
  ok: boolean
  /** Link yang disimpan di baris bukti (file tunggal → link file; banyak file/folder → link folder). */
  url?: string
  jenis?: 'file' | 'folder'
  terunggah: number
  gagal: { nama: string; alasan: string }[]
  error?: string
}

/**
 * Unggah satu bukti dukung yang bisa berisi 1 file, banyak file, atau satu folder utuh.
 * - 1 file biasa (tanpa folderId) → file langsung di folder butir, baris berisi link file.
 * - Banyak file / folder → dibuat subfolder bernama `nama`, semua file (beserta subfoldernya bila
 *   memilih folder) diunggah ke sana, baris berisi link folder.
 * - opts.folderId → tambahkan file ke subfolder bukti yang sudah ada.
 * Kegagalan per file dicatat (tidak membatalkan file lain).
 */
export async function uploadBukti(
  files: File[],
  target: string,
  nama: string,
  opts: {
    folderId?: string
    /** Selalu buat folder walau hanya 1 file (bukti checklist: sering lebih dari satu dokumen). */
    selaluFolder?: boolean
    onProgress?: (selesai: number, total: number) => void
  } = {},
): Promise<HasilBukti> {
  const list = files.filter(f => f && f.size >= 0 && !fileSampah(f))
  if (!list.length) return { ok: false, terunggah: 0, gagal: [], error: 'Tidak ada file dipilih' }
  const gagal: HasilBukti['gagal'] = []
  const terlaluBesar = (f: File) => f.size > MAX_MB * 1024 * 1024
  const kosong = (f: File) => f.size === 0

  // Satu file biasa → perilaku lama (link file).
  if (!opts.folderId && !opts.selaluFolder && list.length === 1 && !relPath(list[0])) {
    const f = list[0]
    if (terlaluBesar(f)) return { ok: false, terunggah: 0, gagal: [], error: `File terlalu besar (maks ${MAX_MB} MB)` }
    if (kosong(f)) return { ok: false, terunggah: 0, gagal: [], error: 'File kosong' }
    opts.onProgress?.(0, 1)
    const r = await uploadDriveFile(f, target, nama)
    opts.onProgress?.(1, 1)
    if (!r.ok || !r.file) return { ok: false, terunggah: 0, gagal: [], error: r.error || 'Gagal mengunggah' }
    return { ok: true, url: r.file.url, jenis: 'file', terunggah: 1, gagal: [] }
  }

  // Banyak file / folder → subfolder bukti.
  let root: { id: string; url: string }
  try {
    root = opts.folderId
      ? { id: opts.folderId, url: `https://drive.google.com/drive/folders/${opts.folderId}?usp=sharing` }
      : await createDriveFolder(target, nama)
  } catch (e) {
    return { ok: false, terunggah: 0, gagal: [], error: e instanceof Error ? e.message : 'Gagal membuat folder' }
  }

  // Subfolder dibuat berurutan (cache per path) agar tidak ganda.
  const folderCache = new Map<string, Promise<string>>([['', Promise.resolve(root.id)]])
  const pastikanFolder = (segs: string[]): Promise<string> => {
    const key = segs.join('/')
    const ada = folderCache.get(key)
    if (ada) return ada
    const p = pastikanFolder(segs.slice(0, -1)).then(pid => createDriveFolder(target, segs[segs.length - 1], pid).then(f => f.id))
    folderCache.set(key, p)
    return p
  }

  let selesai = 0
  let terunggah = 0
  const total = list.length
  opts.onProgress?.(0, total)
  const antrean = [...list]
  const pekerja = async () => {
    for (let f = antrean.shift(); f; f = antrean.shift()) {
      const rp = relPath(f)
      // Folder teratas hasil pilih-folder diganti oleh subfolder bukti `nama`.
      const segs = rp ? rp.split('/').slice(1, -1).filter(Boolean) : []
      try {
        if (terlaluBesar(f)) throw new Error(`lebih dari ${MAX_MB} MB`)
        if (kosong(f)) throw new Error('file kosong')
        const fid = await pastikanFolder(segs)
        const r = await uploadDriveFile(f, target, f.name, fid)
        if (!r.ok) throw new Error(r.error || 'gagal')
        terunggah++
      } catch (e) {
        gagal.push({ nama: rp || f.name, alasan: e instanceof Error ? e.message : 'gagal' })
      } finally {
        selesai++
        opts.onProgress?.(selesai, total)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, total) }, pekerja))
  return {
    ok: terunggah > 0,
    url: root.url,
    jenis: 'folder',
    terunggah,
    gagal,
    error: terunggah ? undefined : gagal[0]?.alasan || 'Semua file gagal diunggah',
  }
}

/** Ringkasan hasil untuk toast. */
export function ringkasHasil(h: HasilBukti, nama: string): string {
  if (!h.ok) return h.error || 'Gagal mengunggah'
  if (h.jenis === 'file') return `"${nama}" terunggah ke Google Drive ✓`
  if (h.terunggah === 1 && !h.gagal.length) return `"${nama}" terunggah ke folder bukti di Google Drive ✓ — file lain bisa ditambah lewat tombol Tambah file`
  const g = h.gagal.length
  return g
    ? `${h.terunggah} file terunggah ke folder "${nama}", ${g} gagal: ${h.gagal
        .slice(0, 3)
        .map(x => `${x.nama} (${x.alasan})`)
        .join('; ')}${g > 3 ? '…' : ''}`
    : `${h.terunggah} file terunggah ke folder "${nama}" di Google Drive ✓`
}

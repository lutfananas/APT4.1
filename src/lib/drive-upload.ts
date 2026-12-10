/**
 * Helper klien: unggah file bukti ke Google Drive lewat /api/upload
 * (Pages Function sebagai proxy — kredensial OAuth tetap di server).
 * `nama` opsional: nama file di Drive (ekstensi ditambahkan server bila belum ada).
 */
export async function uploadDriveFile(
  file: File,
  target: string,
  nama?: string,
): Promise<{ ok: boolean; error?: string; file?: { nama: string; url: string; size?: number; folder?: string } }> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('target', target)
  if (nama && nama.trim()) fd.append('nama', nama.trim())
  const r = await fetch('/api/upload', { method: 'POST', body: fd })
  const j = (await r.json().catch(() => null)) as
    | { ok?: boolean; error?: string; file?: { nama: string; url: string; size?: number; folder?: string } }
    | null
  if (r.ok && j?.ok && j.file) return { ok: true, file: j.file }
  return { ok: false, error: j?.error || `Gagal mengunggah (${r.status})` }
}

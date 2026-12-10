'use client'

/**
 * Tombol upload bukti dukung langsung ke Google Drive.
 * File dikirim ke /api/upload (Pages Function sebagai proxy — kredensial OAuth
 * tetap di server), lalu link Drive ditambahkan ke daftar bukti entri terkait
 * dan langsung disimpan ke database lewat flow /api/save yang ada.
 */
import React, { useRef, useState } from 'react'
import { CloudUpload, Loader2 } from 'lucide-react'
import { useStore } from './store'

export function BuktiUpload({
  target,
  hint,
  disabled,
  onAdd,
}: {
  /** Kode target folder Drive: L01..L24 (tabel LKPT) atau B<kode> (folder Bukti Dukung butir). */
  target: string
  /** Info folder tujuan yang tampil di sebelah tombol. */
  hint: string
  disabled?: boolean
  /** Dipanggil setelah file sukses terunggah — parent menambah entri + menyimpan. */
  onAdd: (e: { nama: string; url: string }) => Promise<void> | void
}) {
  const { showToast } = useStore()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const doUpload = async (f: File) => {
    if (!f) return
    setBusy(true)
    setErr(null)
    try {
      const fd = new FormData()
      fd.append('file', f)
      fd.append('target', target)
      const r = await fetch('/api/upload', { method: 'POST', body: fd })
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; file?: { nama: string; url: string } } | null
      if (r.ok && j?.ok && j.file) {
        await onAdd({ nama: j.file.nama, url: j.file.url })
        showToast('Bukti terunggah ke Google Drive ✓')
        if (ref.current) ref.current.value = ''
      } else {
        setErr(j?.error || `Gagal mengunggah (${r.status})`)
      }
    } catch {
      setErr('Koneksi gagal — coba lagi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <button
        type="button"
        className="btn ghost"
        disabled={disabled || busy}
        onClick={() => ref.current?.click()}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
        {busy ? 'Mengunggah…' : 'Upload bukti ke Google Drive'}
      </button>
      <input
        ref={ref}
        type="file"
        hidden
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
        onChange={e => e.target.files?.[0] && void doUpload(e.target.files[0])}
      />
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{hint}</span>
      {err && <span style={{ fontSize: 12, color: 'var(--bad)' }}>{err}</span>}
    </div>
  )
}

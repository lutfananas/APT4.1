'use client'

/**
 * Tombol upload bukti dukung langsung ke Google Drive — untuk file DI LUAR
 * template checklist. File dipilih dulu, lalu nama dokumen bisa diubah sendiri
 * (diisi otomatis dari nama file) sebelum diunggah. File dikirim ke /api/upload
 * (Pages Function sebagai proxy — kredensial OAuth tetap di server), lalu link
 * Drive ditambahkan ke daftar bukti entri terkait dan langsung disimpan ke
 * database lewat flow /api/save yang ada.
 */
import React, { useRef, useState } from 'react'
import { CloudUpload, Loader2, X } from 'lucide-react'
import { useStore } from './store'
import { uploadDriveFile } from '@/lib/drive-upload'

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
  // File yang sudah dipilih, menunggu konfirmasi nama sebelum diunggah.
  const [pending, setPending] = useState<{ file: File; nama: string } | null>(null)

  const pilihFile = (f: File) => {
    if (!f) return
    setErr(null)
    const tanpaExt = f.name.replace(/\.[A-Za-z0-9]{1,8}$/, '').trim()
    setPending({ file: f, nama: tanpaExt || f.name })
  }

  const doUpload = async () => {
    if (!pending) return
    const nama = pending.nama.trim()
    if (!nama) {
      setErr('Nama dokumen wajib diisi')
      return
    }
    setBusy(true)
    setErr(null)
    try {
      const res = await uploadDriveFile(pending.file, target, nama)
      if (res.ok && res.file) {
        await onAdd({ nama, url: res.file.url })
        showToast('Bukti terunggah ke Google Drive ✓')
        setPending(null)
        if (ref.current) ref.current.value = ''
      } else {
        setErr(res.error || 'Gagal mengunggah')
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
        <CloudUpload className="h-4 w-4" />
        Upload file bukti lain (beri nama sendiri)
      </button>
      <input
        ref={ref}
        type="file"
        hidden
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
        onChange={e => e.target.files?.[0] && pilihFile(e.target.files[0])}
      />
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{hint}</span>
      {err && <span style={{ fontSize: 12, color: 'var(--bad)' }}>{err}</span>}
      {pending && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            padding: '8px 10px',
            borderRadius: 10,
            border: '1px dashed var(--border, #ccc)',
            background: 'var(--soft, rgba(0,0,0,.03))',
          }}
        >
          <span style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
            {pending.file.name} → nama dokumen:
          </span>
          <input
            type="text"
            value={pending.nama}
            aria-label="Nama dokumen bukti"
            disabled={busy}
            autoFocus
            style={{ flex: '1 1 240px' }}
            onChange={e => setPending(p => p && { ...p, nama: e.target.value })}
            onKeyDown={e => {
              if (e.key === 'Enter') void doUpload()
            }}
          />
          <button type="button" className="btn pri" disabled={busy || !pending.nama.trim()} onClick={() => void doUpload()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
            {busy ? 'Mengunggah…' : 'Unggah ke Drive'}
          </button>
          <button
            type="button"
            className="icon"
            aria-label="Batalkan"
            disabled={busy}
            onClick={() => {
              setPending(null)
              if (ref.current) ref.current.value = ''
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}

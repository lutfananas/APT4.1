'use client'

/**
 * Tombol upload bukti dukung langsung ke Google Drive — untuk file DI LUAR
 * template checklist. Satu bukti bisa berupa 1 file, banyak file, atau satu folder utuh
 * (banyak file/folder → dibuat subfolder bukti, baris berisi link folder).
 * File dipilih dulu, lalu nama dokumen bisa diubah sendiri
 * (diisi otomatis dari nama file) sebelum diunggah. File dikirim ke /api/upload
 * (Pages Function sebagai proxy — kredensial OAuth tetap di server), lalu link
 * Drive ditambahkan ke daftar bukti entri terkait dan langsung disimpan ke
 * database lewat flow /api/save yang ada.
 */
import React, { useRef, useState } from 'react'
import { CloudUpload, FolderUp, Loader2, X } from 'lucide-react'
import { useStore } from './store'
import { namaFolderPilihan, ringkasHasil, uploadBukti } from '@/lib/drive-upload'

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
  const dirRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState<[number, number] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  // File yang sudah dipilih, menunggu konfirmasi nama sebelum diunggah.
  const [pending, setPending] = useState<{ files: File[]; nama: string; folder: string } | null>(null)

  const reset = () => {
    setPending(null)
    if (ref.current) ref.current.value = ''
    if (dirRef.current) dirRef.current.value = ''
  }

  const pilihFile = (fl: FileList | null) => {
    const files = Array.from(fl || [])
    if (!files.length) return
    setErr(null)
    const folder = namaFolderPilihan(files)
    const tanpaExt = files[0].name.replace(/\.[A-Za-z0-9]{1,8}$/, '').trim()
    setPending({ files, folder, nama: folder || (files.length === 1 ? tanpaExt || files[0].name : '') })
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
      const res = await uploadBukti(pending.files, target, nama, { onProgress: (a, b) => setProg([a, b]) })
      if (res.ok && res.url) {
        await onAdd({ nama, url: res.url })
        showToast(ringkasHasil(res, nama))
        if (res.gagal.length) setErr(`${res.gagal.length} file gagal — tambahkan lagi lewat tombol "Tambah file" pada barisnya`)
        reset()
      } else {
        setErr(res.error || 'Gagal mengunggah')
      }
    } catch {
      setErr('Koneksi gagal — coba lagi')
    } finally {
      setBusy(false)
      setProg(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      {/* Mode lihat: tombol unggah disembunyikan — pemirsa hanya melihat keterangan. */}
      {!disabled && (
        <>
          <button
            type="button"
            className="btn ghost"
            disabled={busy}
            onClick={() => ref.current?.click()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <CloudUpload className="h-4 w-4" />
            Upload file bukti lain (boleh banyak file)
          </button>
          <button
            type="button"
            className="btn ghost"
            disabled={busy}
            onClick={() => dirRef.current?.click()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            title="Pilih satu folder — seluruh isinya (termasuk subfolder) diunggah sebagai satu bukti"
          >
            <FolderUp className="h-4 w-4" />
            Upload folder
          </button>
        </>
      )}
      <input
        ref={ref}
        type="file"
        hidden
        multiple
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
        onChange={e => pilihFile(e.target.files)}
      />
      <input
        ref={dirRef}
        type="file"
        hidden
        multiple
        {...({ webkitdirectory: '', directory: '' } as unknown as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={e => pilihFile(e.target.files)}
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
            {pending.files.length === 1
              ? pending.files[0].name
              : `${pending.folder ? `Folder "${pending.folder}" · ` : ''}${pending.files.length} file (${(
                  pending.files.reduce((a, f) => a + f.size, 0) /
                  1024 /
                  1024
                ).toFixed(1)} MB) → disimpan sebagai satu folder bukti`}{' '}
            → nama dokumen:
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
            {busy ? (prog && prog[1] > 1 ? `Mengunggah ${prog[0]}/${prog[1]}…` : 'Mengunggah…') : 'Unggah ke Drive'}
          </button>
          <button
            type="button"
            className="icon"
            aria-label="Batalkan"
            disabled={busy}
            onClick={reset}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}

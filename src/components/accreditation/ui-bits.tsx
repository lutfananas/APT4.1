'use client'

/**
 * Komponen kecil lintas tab dengan kelas desain asli:
 * SaveBar (savebar), LinkEditor (links/lnk/chip), pill status, Shield larangan.
 */
import React from 'react'
import { Check, Eye, FilePlus2, Loader2, Plus, RefreshCw, X } from 'lucide-react'
import { useStore } from './store'
import { driveFolderId, ringkasHasil, uploadBukti } from '@/lib/drive-upload'
import type { DenyCtx } from '@/lib/accreditation'

export const ST_OPTIONS = ['Belum mulai', 'Draf', 'Review', 'Final']
export const ST_LKPT_OPTIONS = ['Belum mulai', 'Pengisian', 'Verifikasi', 'Lengkap', 'Tidak berlaku']
export const KERANGKA_DEFAULT = [
  'UNITA telah menetapkan kebijakan dan mekanisme [ISI: topik butir] yang dijabarkan dalam [ISI: dokumen/SK, nomor dan tahun] dan dijalankan secara berjenjang oleh [ISI: unit pelaksana] melalui [ISI: mekanisme/SOP], dengan perangkat formal berupa [ISI: daftar perangkat].',
  'Selama tiga tahun terakhir (TS-2, TS-1, dan TS), pelaksanaannya ditunjukkan oleh capaian [ISI: data kunci, sertakan angka/persentase dan sumbernya]. Tren tiga tahun bergerak [ISI: naik/stabil/turun] dari [ISI: nilai TS-2] menjadi [ISI: nilai TS], dibuktikan dokumen sahih dan tautan yang dapat diakses asesor.',
  'Pemosisian terhadap deskriptor Unggul: ambang menuntut [ISI: inti ambang skor Unggul butir ini], dan posisi UNITA [ISI: memenuhi/melampaui ambang] karena [ISI: bukti kunci].',
  'Dalam siklus PPEPP, pelaksanaan dievaluasi melalui [ISI: mekanisme evaluasi, misalnya AMI dan monev] dengan temuan [ISI: temuan utama]; ditindaklanjuti melalui [ISI: PTK/RTL — contoh, status], menghasilkan [ISI: perbaikan terukur]. Kendala [ISI: kendala utama] diatasi dengan [ISI: langkah, target, waktu]. Dengan demikian, butir ini memenuhi deskriptor Unggul karena [ISI: simpulan alasan].',
].join('\n')

export const isUrl = (u?: string) => /^https?:\/\/\S+$/i.test(u || '')

/** ID file Drive dari URL link bukti — untuk hapus baris → file ke tempat sampah Drive. */
export const driveFileId = (u?: string): string | null => u?.match(/\/file\/d\/([A-Za-z0-9_-]{20,})\//)?.[1] || null

/** Rapikan daftar link (trim, buang baris kosong); field tambahan seperti url_asal (jejak migrasi) dipertahankan. */
export const cleanLinks = (l?: { nama: string; url: string; url_asal?: string }[]) =>
  (l || [])
    .map(x => ({ ...x, nama: (x.nama || '').trim(), url: (x.url || '').trim() }))
    .filter(x => x.nama || x.url)

export function statusTone(s?: string): 'ok' | 'bad' | 'na' | '' {
  switch (s) {
    case 'Final':
    case 'Lengkap':
    case 'Selesai':
      return 'ok'
    case 'Tidak berlaku':
      return 'bad'
    default:
      return 'na'
  }
}

export function StatusPill({ s, glass }: { s?: string; glass?: boolean }) {
  return (
    <span className={`pill ${statusTone(s)}${glass ? ' glass' : ''}`}>{s || 'Belum mulai'}</span>
  )
}

/** Label field — dipakai di dalam wrapper .field atau .ask/.fill */
export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span>{children}</span>
}

export function FieldHint({ children }: { children: React.ReactNode }) {
  return <small>{children}</small>
}

/**
 * Perisai larangan: overlay transparan di atas area isian milik akun lain.
 * Isian TETAP TERLIHAT, tetapi setiap klik memunculkan popup larangan.
 */
export function Shield({ ctx }: { ctx: DenyCtx }) {
  const { showDenied } = useStore()
  return (
    <div
      className="shield"
      title="Terkunci untuk akun ini"
      aria-hidden="true"
      onClick={e => {
        e.preventDefault()
        e.stopPropagation()
        showDenied(ctx)
      }}
    />
  )
}

/** Bar simpan gaya asli: tombol pri + pesan status + info penyimpan terakhir. */
export function SaveBar({
  path,
  dirty,
  onDirtyChange,
  onSave,
  storedAt,
  storedBy,
  canEdit,
}: {
  path: string
  dirty: boolean
  onDirtyChange: (d: boolean) => void
  onSave: () => Promise<boolean>
  storedAt?: string
  storedBy?: string
  canEdit: boolean
}) {
  const { saving, showToast } = useStore()
  const busy = saving === path
  const fmt = (iso?: string) => {
    if (!iso) return 'Belum pernah disimpan'
    const d = new Date(iso)
    if (isNaN(+d)) return 'Belum pernah disimpan'
    return `Terakhir disimpan${storedBy ? ' oleh ' + storedBy : ''} · ${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  const doSave = async () => {
    const ok = await onSave()
    if (ok) {
      onDirtyChange(false)
      showToast('Tersimpan ke database ✓')
    }
  }
  return (
    <div className="savebar">
      {canEdit ? (
        <button type="button" className="btn pri" onClick={doSave} disabled={busy || !dirty} style={!dirty ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {busy ? 'Menyimpan…' : 'Simpan ke database'}
        </button>
      ) : (
        <span className="pill lock">Hanya lihat · terkunci untuk akun ini</span>
      )}
      <span className="msg" data-s={dirty ? 'dirty' : undefined}>
        {dirty ? 'Ada perubahan belum disimpan' : ''}
      </span>
      <span className="who">{fmt(storedAt)}</span>
    </div>
  )
}

/** Editor daftar link bukti gaya asli (nama + URL + tombol hapus ikon) + checklist bukti wajib (butir & kriteria). */
export function LinkEditor({
  links,
  setLinks,
  disabled,
  saran = [],
  saranKriteria = [],
  namaKriteria = '',
  target,
  onReplace,
  onAdd,
}: {
  links: { nama: string; url: string }[]
  setLinks: (l: { nama: string; url: string }[]) => void
  disabled: boolean
  saran?: string[]
  /** Daftar bukti wajib tingkat kriteria (dari BUKTI di accreditation.json). */
  saranKriteria?: string[]
  namaKriteria?: string
  /** Kode target folder Drive (B<kode> / L01..L24) — wajib bila onReplace/onAdd diisi. */
  target?: string
  /** Jika diisi: baris berlink Drive dapat "Ganti file" — unggah versi baru, file lama ke tempat sampah Drive. */
  onReplace?: (ix: number, e: { nama: string; url: string }) => Promise<void> | void
  /** Jika diisi: chip checklist langsung unggah file ke Drive dengan nama sesuai template (baris baru + simpan). */
  onAdd?: (e: { nama: string; url: string }) => Promise<void> | void
}) {
  const { showToast } = useStore()
  const have = new Set(links.map(l => (l.nama || '').trim()))
  const patch = (i: number, p: Partial<{ nama: string; url: string }>) => setLinks(links.map((x, ix) => (ix === i ? { ...x, ...p } : x)))
  const tercantum = saran.filter(nm => have.has(nm)).length

  // ==== Ganti file sekali klik (baris berlink Google Drive) ====
  const [replIx, setReplIx] = React.useState<number | null>(null)
  const [replBusy, setReplBusy] = React.useState(false)
  const replRef = React.useRef<HTMLInputElement>(null)
  const doReplace = async (f: File) => {
    const ix = replIx
    if (!f || ix === null || !target) return
    setReplBusy(true)
    try {
      const fd = new FormData()
      fd.append('file', f)
      fd.append('target', target)
      const r = await fetch('/api/upload', { method: 'POST', body: fd })
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; file?: { nama: string; url: string } } | null
      if (!(r.ok && j?.ok && j.file)) throw new Error(j?.error || `Gagal mengunggah (${r.status})`)
      const oldId = driveFileId(links[ix]?.url)
      patch(ix, { url: j.file.url })
      // File lama dipindah ke tempat sampah Drive (diam-diam), sama seperti hapus baris.
      if (oldId)
        void fetch('/api/upload', {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ fileId: oldId }),
        }).catch(() => {})
      void onReplace?.(ix, { nama: j.file.nama, url: j.file.url })
      showToast('File diganti — versi lama pindah ke tempat sampah Drive ✓')
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal mengganti file')
    } finally {
      setReplBusy(false)
      setReplIx(null)
      if (replRef.current) replRef.current.value = ''
    }
  }

  // ==== Unggah langsung dari chip checklist: nama otomatis sesuai template ====
  const [chipBusy, setChipBusy] = React.useState<string | null>(null)
  const chipRef = React.useRef<HTMLInputElement>(null)
  const chipNamaRef = React.useRef<string>('')
  const doChipUpload = async (files: File[]) => {
    const nm = chipNamaRef.current
    if (!files.length || !nm || !target || !onAdd) return
    setChipBusy(nm)
    try {
      const res = await uploadBukti(files, target, nm)
      if (!res.ok || !res.url) throw new Error(res.error || 'Gagal mengunggah')
      await onAdd({ nama: nm, url: res.url })
      showToast(ringkasHasil(res, nm))
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal mengunggah')
    } finally {
      setChipBusy(null)
      if (chipRef.current) chipRef.current.value = ''
    }
  }

  // ==== Tambah file ke baris bukti berupa folder Drive (bukti multi-file) ====
  const [addIx, setAddIx] = React.useState<number | null>(null)
  const [addProg, setAddProg] = React.useState<string>('')
  const addRef = React.useRef<HTMLInputElement>(null)
  const doAddToFolder = async (files: File[]) => {
    const ix = addIx
    const fid = ix === null ? null : driveFolderId(links[ix]?.url)
    if (!files.length || ix === null || !fid || !target) return
    try {
      const nm = links[ix]?.nama || 'bukti'
      const res = await uploadBukti(files, target, nm, { folderId: fid, onProgress: (a, b) => setAddProg(`${a}/${b}`) })
      showToast(ringkasHasil(res, nm))
    } finally {
      setAddIx(null)
      setAddProg('')
      if (addRef.current) addRef.current.value = ''
    }
  }

  /** Hapus satu baris bukti; bila barisnya berlink file Drive, file dipindah ke tempat sampah Drive.
   *  Baris berupa folder Drive TIDAK menyentuh foldernya (isi folder tetap aman). */
  const hapusBaris = (ix: number) => {
    const id = driveFileId(links[ix]?.url)
    setLinks(links.filter((_, i2) => i2 !== ix))
    if (id)
      void fetch('/api/upload', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fileId: id }),
      }).catch(() => {})
  }

  return (
    <div className="links">
      {links.map((l, i) => (
        <div key={i} className="lnk">
          <input
            type="text"
            placeholder="Nama dokumen"
            aria-label="Nama dokumen bukti"
            value={l.nama}
            disabled={disabled}
            onChange={e => patch(i, { nama: e.target.value })}
          />
          <input
            type="url"
            placeholder="https://drive.google.com/…"
            aria-label="Link bukti"
            value={l.url}
            disabled={disabled}
            onChange={e => patch(i, { url: e.target.value.trim() })}
          />
          {isUrl(l.url) && (
            <a
              className="openlink"
              style={{ width: 32, textAlign: 'center', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Lihat lampiran di tab baru"
              title="Lihat lampiran di tab baru"
            >
              <Eye className="h-4 w-4" />
            </a>
          )}
          {isUrl(l.url) && onReplace && target && driveFolderId(l.url) && (
            <button
              type="button"
              className="icon"
              aria-label="Tambah file ke folder bukti"
              title="Tambah file ke folder bukti ini di Google Drive (boleh banyak file sekaligus)"
              disabled={disabled || addIx !== null}
              onClick={() => {
                setAddIx(i)
                addRef.current?.click()
              }}
            >
              {addIx === i ? (
                addProg ? <span style={{ fontSize: 10 }}>{addProg}</span> : <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FilePlus2 className="h-4 w-4" />
              )}
            </button>
          )}
          {isUrl(l.url) && onReplace && target && driveFileId(l.url) && (
            <button
              type="button"
              className="icon"
              aria-label="Ganti file di Google Drive"
              title="Ganti file: unggah versi baru ke folder yang sama — file lama pindah ke tempat sampah Drive"
              disabled={disabled || replBusy}
              onClick={() => {
                setReplIx(i)
                replRef.current?.click()
              }}
            >
              {replBusy && replIx === i ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            className="icon"
            aria-label="Hapus baris bukti"
            disabled={disabled}
            title={driveFileId(l.url) ? 'Hapus baris — file di Google Drive dipindah ke tempat sampah' : 'Hapus baris'}
            onClick={() => hapusBaris(i)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      {onReplace && target && (
        <input
          ref={replRef}
          type="file"
          hidden
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
          onChange={e => e.target.files?.[0] && void doReplace(e.target.files[0])}
        />
      )}
      {onReplace && target && (
        <input
          ref={addRef}
          type="file"
          hidden
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
          onChange={e => void doAddToFolder(Array.from(e.target.files || []))}
        />
      )}
      {onAdd && target && !disabled && (
        <input
          ref={chipRef}
          type="file"
          hidden
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
          onChange={e => void doChipUpload(Array.from(e.target.files || []))}
        />
      )}
      {!disabled && (
        <button type="button" className="btn ghost" onClick={() => setLinks([...links, { nama: '', url: '' }])}>
          <Plus className="h-3.5 w-3.5" /> Tambah link bukti
        </button>
      )}
      {/* CHECKLIST WAJIB TINGKAT BUTIR — selalu tampil (termasuk mode lihat) agar PIC tahu bukti apa saja yang harus lengkap */}
      {saran.length > 0 && (
        <div className="chips">
          <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
            Bukti wajib butir ini ({tercantum}/{saran.length} tercantum){disabled ? ' —' : ' — klik item untuk mengunggah file ke Google Drive (boleh banyak file — otomatis jadi satu folder; nama sesuai daftar):'}
          </span>
          {saran.map(nm => (
            <button
              key={nm}
              type="button"
              className="chip"
              disabled={disabled || have.has(nm) || chipBusy === nm}
              title={have.has(nm) ? 'Sudah ada di daftar link di atas' : disabled ? '' : 'Unggah file bukti ini ke Google Drive — nama dokumen otomatis sesuai daftar'}
              onClick={() => {
                if (!onAdd || !target) {
                  setLinks([...links, { nama: nm, url: '' }])
                  return
                }
                chipNamaRef.current = nm
                chipRef.current?.click()
              }}
            >
              {chipBusy === nm ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : have.has(nm) ? '✓ ' : disabled ? '• ' : '+ '}
              {nm}
            </button>
          ))}
        </div>
      )}
      {/* CHECKLIST WAJIB TINGKAT KRITERIA — hanya item kriteria yang DIPETAKAN ke butir ini
          (BUKTI_PETA), sehingga tidak mengulang seluruh daftar kriteria di setiap butir */}
      {saranKriteria.length > 0 && (
        <div className="chips">
          <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
            {`Bukti wajib Kriteria ${namaKriteria} yang dipetakan ke butir ini${disabled ? ':' : ' — klik item untuk mengunggah file ke Google Drive (boleh banyak file — otomatis jadi satu folder; nama sesuai daftar):'}`}
          </span>
          {saranKriteria.map(nm => (
            <button
              key={nm}
              type="button"
              className="chip"
              disabled={disabled || have.has(nm) || chipBusy === nm}
              title={have.has(nm) ? 'Sudah ada di daftar link di atas' : disabled ? '' : 'Unggah file bukti ini ke Google Drive — nama dokumen otomatis sesuai daftar'}
              onClick={() => {
                if (!onAdd || !target) {
                  setLinks([...links, { nama: nm, url: '' }])
                  return
                }
                chipNamaRef.current = nm
                chipRef.current?.click()
              }}
            >
              {chipBusy === nm ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : have.has(nm) ? '✓ ' : disabled ? '• ' : '+ '}
              {nm}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

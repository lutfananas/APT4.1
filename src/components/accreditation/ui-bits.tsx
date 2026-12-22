'use client'

/**
 * Komponen kecil lintas tab dengan kelas desain asli:
 * SaveBar (savebar), LinkEditor (links/lnk/chip), pill status, Shield larangan.
 */
import React from 'react'
import { Check, CheckCircle2, Eye, FilePlus2, FolderUp, Loader2, Plus, RefreshCw, X } from 'lucide-react'
import { useStore } from './store'
import { createDriveFolder, driveFolderId, ringkasHasil, trashDriveItem, uploadBukti } from '@/lib/drive-upload'
import { normBuktiNama, type DenyCtx } from '@/lib/accreditation'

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
  onRemove,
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
  onReplace?: (ix: number, e: { nama: string; url: string }) => Promise<boolean | void> | boolean | void
  /** Jika diisi: chip checklist langsung unggah file ke Drive dengan nama sesuai template (baris baru + simpan). */
  onAdd?: (e: { nama: string; url: string }) => Promise<void> | void
  /** Jika diisi: hapus baris langsung disimpan (true = tersimpan); setelah itu file/folder Drive-nya dibuang ke sampah. */
  onRemove?: (next: { nama: string; url: string }[]) => Promise<boolean>
}) {
  const { showToast } = useStore()
  // Status per item wajib: 'ada' (terunggah: nama cocok + link ada), 'pranala' (baris ada, link kosong), 'kurang'.
  const wajibSemua = [...saran, ...saranKriteria]
  const barisNama = new Map(links.map(l => [normBuktiNama(l.nama), l]))
  const cekItem = (nm: string): 'ada' | 'pranala' | 'kurang' => {
    const r = barisNama.get(normBuktiNama(nm))
    if (!r) return 'kurang'
    return (r.url || '').trim() ? 'ada' : 'pranala'
  }
  const stSaran = saran.map(cekItem)
  const stKriteria = saranKriteria.map(cekItem)
  const terunggahSemua = [...stSaran, ...stKriteria].filter(x => x === 'ada').length
  const lengkapSemua = wajibSemua.length > 0 && terunggahSemua === wajibSemua.length
  const [tampilDaftar, setTampilDaftar] = React.useState(false)
  const patch = (i: number, p: Partial<{ nama: string; url: string }>) => setLinks(links.map((x, ix) => (ix === i ? { ...x, ...p } : x)))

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
      // Simpan dulu; file lama baru dibuang ke sampah Drive setelah link baru tersimpan.
      const tersimpan = await onReplace?.(ix, { nama: j.file.nama, url: j.file.url })
      if (tersimpan === false) throw new Error('File baru terunggah, tetapi gagal disimpan — file lama tidak dibuang')
      const dipakaiLain = links.some((l, i2) => i2 !== ix && l.url.includes(oldId || '\u0000'))
      if (oldId && !dipakaiLain) {
        const t = await trashDriveItem(target, oldId)
        showToast(t.ok ? 'File diganti — versi lama pindah ke tempat sampah Drive ✓' : `File diganti, tetapi versi lama gagal dibuang: ${t.error}`)
      } else showToast('File diganti ✓')
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal mengganti file')
    } finally {
      setReplBusy(false)
      setReplIx(null)
      if (replRef.current) replRef.current.value = ''
    }
  }

  // ==== Unggah langsung dari chip checklist: nama otomatis sesuai template ====
  // Bukti checklist sering lebih dari satu dokumen → selalu dibuat sebagai folder bukti,
  // sehingga file berikutnya bisa ditambah kapan saja (chip ✓ / tombol Tambah file).
  const [chipBusy, setChipBusy] = React.useState<string | null>(null)
  const [chipPilih, setChipPilih] = React.useState<string | null>(null)
  const chipRef = React.useRef<HTMLInputElement>(null)
  const chipDirRef = React.useRef<HTMLInputElement>(null)
  const chipNamaRef = React.useRef<string>('')
  const doChipUpload = async (files: File[]) => {
    const nm = chipNamaRef.current
    setChipPilih(null)
    if (!files.length || !nm || !target || !onAdd) return
    setChipBusy(nm)
    try {
      const res = await uploadBukti(files, target, nm, { selaluFolder: true })
      if (!res.ok || !res.url) throw new Error(res.error || 'Gagal mengunggah')
      await onAdd({ nama: nm, url: res.url })
      showToast(ringkasHasil(res, nm))
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal mengunggah')
    } finally {
      setChipBusy(null)
      if (chipRef.current) chipRef.current.value = ''
      if (chipDirRef.current) chipDirRef.current.value = ''
    }
  }

  // ==== Tambah file ke baris bukti (bukti multi-file) ====
  // Baris folder → file masuk ke folder itu. Baris satu-file → dibuat folder bernama bukti,
  // file lama DIPINDAH ke dalamnya (tidak dihapus), link baris diganti ke folder, lalu file baru masuk.
  const [addIx, setAddIx] = React.useState<number | null>(null)
  const [addProg, setAddProg] = React.useState<string>('')
  const [addBusy, setAddBusy] = React.useState(false)
  const addRef = React.useRef<HTMLInputElement>(null)
  const mulaiTambah = (ix: number) => {
    setAddIx(ix)
    addRef.current?.click()
  }
  const doAddToFolder = async (files: File[]) => {
    const ix = addIx
    if (!files.length || ix === null || !target) {
      setAddIx(null)
      return
    }
    setAddBusy(true)
    try {
      const nm = links[ix]?.nama || 'bukti'
      let fid = driveFolderId(links[ix]?.url)
      const fileLama = driveFileId(links[ix]?.url)
      if (!fid && fileLama) {
        setAddProg('…')
        const f = await createDriveFolder(target, nm, undefined, fileLama)
        fid = f.id
        patch(ix, { url: f.url })
        await onReplace?.(ix, { nama: nm, url: f.url })
      }
      if (!fid) throw new Error('Baris ini bukan file/folder Google Drive hasil unggah')
      const res = await uploadBukti(files, target, nm, { folderId: fid, onProgress: (a, b) => setAddProg(`${a}/${b}`) })
      showToast(ringkasHasil(res, nm))
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal menambah file')
    } finally {
      setAddBusy(false)
      setAddIx(null)
      setAddProg('')
      if (addRef.current) addRef.current.value = ''
    }
  }

  /** Chip checklist: hijau=terunggah ✓, kuning=baris ada tapi link kosong ◌, merah=belum ada ✗ (klik untuk unggah). */
  const renderChip = (nm: string) => {
    const st = cekItem(nm)
    const ada = st !== 'kurang'
    const ixAda = ada ? links.findIndex(l => normBuktiNama(l.nama) === normBuktiNama(nm)) : -1
    const bisaTambah = st === 'ada' && ixAda >= 0 && !!onReplace && !!target && !!(driveFolderId(links[ixAda]?.url) || driveFileId(links[ixAda]?.url))
    // Mode lihat (disabled): chip ✓ yang sudah berlink tetap bisa diklik untuk MEMBUKA buktinya,
    // agar unggahan tim kriteria lain dapat dilihat lintas kriteria tanpa izin edit.
    const bisaBuka = disabled && ada && ixAda >= 0 && isUrl(links[ixAda]?.url)
    return (
      <React.Fragment key={nm}>
        <button
          type="button"
          className={`chip${st === 'ada' ? ' ok' : st === 'pranala' ? ' mid' : ' no'}`}
          disabled={(!bisaBuka && disabled) || chipBusy === nm || addBusy || (ada && !bisaTambah && !disabled)}
          title={
            st === 'ada'
              ? bisaBuka
                ? 'Sudah terunggah — klik untuk membuka buktinya di tab baru'
                : bisaTambah
                  ? 'Sudah terunggah — klik untuk menambah file lain ke bukti ini (masuk ke folder buktinya)'
                  : 'Sudah terunggah'
              : st === 'pranala'
                ? 'Baris sudah dibuat tetapi linknya masih kosong — lengkapi link di daftar atas agar dihitung terunggah'
                : disabled
                  ? 'Belum terunggah'
                  : 'BELUM terunggah — klik untuk mengunggah ke Google Drive (boleh banyak file atau satu folder; nama otomatis sesuai daftar)'
          }
          onClick={() => {
            if (disabled) {
              if (bisaBuka && ixAda >= 0) window.open(links[ixAda].url, '_blank', 'noopener,noreferrer')
              return
            }
            if (ada) {
              if (bisaTambah) mulaiTambah(ixAda)
              return
            }
            if (!onAdd || !target) {
              setLinks([...links, { nama: nm, url: '' }])
              return
            }
            chipNamaRef.current = nm
            setChipPilih(p => (p === nm ? null : nm))
          }}
        >
          {chipBusy === nm || (addBusy && addIx === ixAda) ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : st === 'ada' ? (
            '✓ '
          ) : st === 'pranala' ? (
            '◌ '
          ) : disabled ? (
            '✗ '
          ) : (
            '+ '
          )}
          {nm}
          {bisaTambah && !disabled ? ' · + file' : bisaBuka ? ' · buka' : ''}
        </button>
        {chipPilih === nm && !disabled && (
          <span className="chip" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', background: 'transparent' }}>
            <button
              type="button"
              className="btn"
              style={{ background: '#ea580c', borderColor: '#ea580c', color: '#fff' }}
              onClick={() => chipRef.current?.click()}
            >
              <FilePlus2 className="h-3.5 w-3.5" /> Pilih file (boleh banyak)
            </button>
            <button
              type="button"
              className="btn"
              style={{ background: '#7c3aed', borderColor: '#7c3aed', color: '#fff' }}
              onClick={() => chipDirRef.current?.click()}
            >
              <FolderUp className="h-3.5 w-3.5" /> Pilih folder
            </button>
            <button type="button" className="icon" aria-label="Batal" onClick={() => setChipPilih(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        )}
      </React.Fragment>
    )
  }

  /**
   * Hapus satu baris bukti. Dengan onRemove: minta konfirmasi → daftar baru langsung DISIMPAN →
   * setelah tersimpan, file/folder Drive-nya dibuang ke tempat sampah Drive (dapat dipulihkan ±30 hari).
   * Tanpa onRemove: hanya menghapus baris di draf (Drive tidak disentuh).
   */
  const [hapusIx, setHapusIx] = React.useState<number | null>(null)
  const hapusBaris = async (ix: number) => {
    const row = links[ix]
    const next = links.filter((_, i2) => i2 !== ix)
    const driveId = driveFileId(row?.url) || driveFolderId(row?.url)
    if (!onRemove) {
      setLinks(next)
      return
    }
    if (isUrl(row?.url) || (row?.nama || '').trim()) {
      const jenis = driveFolderId(row?.url) ? 'folder beserta seluruh isinya' : 'file'
      const pesan = driveId && target
        ? `Hapus bukti "${row.nama || '(tanpa nama)'}"?\n\nBaris langsung tersimpan terhapus dan ${jenis} di Google Drive dipindah ke Sampah Drive (masih bisa dipulihkan dari Sampah ±30 hari).`
        : `Hapus bukti "${row.nama || '(tanpa nama)'}" dari daftar?`
      if (!window.confirm(pesan)) return
    }
    setHapusIx(ix)
    try {
      const ok = await onRemove(next)
      if (!ok) return // pesan gagal simpan sudah tampil; Drive tidak disentuh
      const dipakaiLain = !!driveId && next.some(l => l.url.includes(driveId))
      if (driveId && target && !dipakaiLain) {
        const t = await trashDriveItem(target, driveId)
        showToast(t.ok ? 'Bukti dihapus — file/folder pindah ke Sampah Google Drive ✓' : `Baris dihapus, tetapi di Drive gagal: ${t.error}`)
      } else showToast('Bukti dihapus ✓')
    } finally {
      setHapusIx(null)
    }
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
          {!disabled && isUrl(l.url) && onReplace && target && (driveFolderId(l.url) || driveFileId(l.url)) && (
            <button
              type="button"
              className="icon"
              aria-label="Tambah file ke folder bukti"
              title={
                driveFolderId(l.url)
                  ? 'Tambah file ke folder bukti ini di Google Drive (boleh banyak file sekaligus)'
                  : 'Tambah file: bukti ini dijadikan folder (file yang ada dipindah ke dalamnya, tidak dihapus), lalu file baru ditambahkan'
              }
              disabled={disabled || addBusy}
              onClick={() => mulaiTambah(i)}
            >
              {addBusy && addIx === i ? (
                addProg ? <span style={{ fontSize: 10 }}>{addProg}</span> : <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FilePlus2 className="h-4 w-4" />
              )}
            </button>
          )}
          {!disabled && isUrl(l.url) && onReplace && target && driveFileId(l.url) && (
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
          {!disabled && (
            <button
              type="button"
              className="icon"
              aria-label="Hapus baris bukti"
              disabled={disabled || hapusIx !== null}
              title={
                onRemove && (driveFileId(l.url) || driveFolderId(l.url))
                  ? 'Hapus bukti — langsung tersimpan; file/folder di Google Drive dipindah ke Sampah Drive'
                  : 'Hapus baris'
              }
              onClick={() => void hapusBaris(i)}
            >
              {hapusIx === i ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
            </button>
          )}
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
        <>
          <input
            ref={chipRef}
            type="file"
            hidden
            multiple
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
            onChange={e => void doChipUpload(Array.from(e.target.files || []))}
          />
          <input
            ref={chipDirRef}
            type="file"
            hidden
            multiple
            {...({ webkitdirectory: '', directory: '' } as unknown as React.InputHTMLAttributes<HTMLInputElement>)}
            onChange={e => void doChipUpload(Array.from(e.target.files || []))}
          />
        </>
      )}
      {!disabled && (
        <button type="button" className="btn ghost" onClick={() => setLinks([...links, { nama: '', url: '' }])}>
          <Plus className="h-3.5 w-3.5" /> Tambah link bukti
        </button>
      )}
      {/* BANNER HIJAU — semua bukti wajib terunggah: pilihan upload disembunyikan (bisa dilihat lagi lewat "Lihat daftar") */}
      {wajibSemua.length > 0 && lengkapSemua && !tampilDaftar && (
        <div className="chips bkt-lengkap" role="status">
          <CheckCircle2 className="h-4 w-4" />
          <b>Semua bukti wajib terunggah ({terunggahSemua}/{wajibSemua.length}) ✓</b>
          <button type="button" className="btn ghost" onClick={() => setTampilDaftar(true)}>
            Lihat daftar
          </button>
        </div>
      )}
      {/* CHECKLIST WAJIB TINGKAT BUTIR — tampil saat belum lengkap (atau saat daftar dibuka);
          hijau = terunggah, kuning = link kosong, merah = belum ada */}
      {(!lengkapSemua || tampilDaftar) && saran.length > 0 && (
        <div className="chips">
          <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
            {`Bukti wajib butir ini (${stSaran.filter(x => x === 'ada').length}/${saran.length} terunggah)${disabled ? ':' : ' — item merah = BELUM terunggah: klik untuk mengunggah ke Drive (boleh banyak file atau satu folder):'}`}
            {lengkapSemua && tampilDaftar && (
              <button type="button" className="btn ghost" style={{ marginLeft: 8 }} onClick={() => setTampilDaftar(false)}>
                Sembunyikan
              </button>
            )}
          </span>
          {saran.map(renderChip)}
        </div>
      )}
      {/* CHECKLIST WAJIB TINGKAT KRITERIA — hanya item kriteria yang DIPETAKAN ke butir ini
          (BUKTI_PETA), sehingga tidak mengulang seluruh daftar kriteria di setiap butir */}
      {(!lengkapSemua || tampilDaftar) && saranKriteria.length > 0 && (
        <div className="chips">
          <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
            {`Bukti wajib Kriteria ${namaKriteria} yang dipetakan ke butir ini (${stKriteria.filter(x => x === 'ada').length}/${saranKriteria.length} terunggah)${disabled ? ':' : ' — klik item merah untuk mengunggah:'}`}
          </span>
          {saranKriteria.map(renderChip)}
        </div>
      )}
    </div>
  )
}

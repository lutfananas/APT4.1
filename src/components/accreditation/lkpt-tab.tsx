'use client'

/**
 * Tab Tabel LKPT — accordion gaya asli (.acc): ringkas dengan mini-meter,
 * fbody ask (kolom diminta + ketentuan) + fill, savebar. LKPT kolaboratif:
 * seluruh akun tim dapat mengisi, tetapi dipetakan per unit penanggung jawab
 * (pemisah grup + chip unit) supaya jelas tabel mana yang datanya siapa.
 */
import React, { useMemo, useState } from 'react'
import { useStore } from './store'
import { LKPT, LKPT_ARSIP, LKPT_GRID, LKPT_PIC, LKPT_UNITS, lkptUnit } from '@/lib/accreditation'
import type { LkptData } from './store'
import { FieldHint, FieldLabel, LinkEditor, SaveBar, StatusPill, ST_LKPT_OPTIONS, cleanLinks } from './ui-bits'
import { Arah, LkptGrid } from './lkpt-grid'
import { adaIsiGrid as gridBerisi, muatIsian, periksaIsian, periksaManual, type IsiGrid } from '@/lib/lkpt-hitung'
import { hitungIndikator, semuaIsian } from '@/lib/lkpt-indikator'
import { BuktiUpload } from './bukti-upload'
import { Eraser, FileDown, FileUp, Loader2, RotateCcw } from 'lucide-react'
import { uploadDriveFile } from '@/lib/drive-upload'

export function LkptTab() {
  const { data } = useStore()
  const [q, setQ] = useState('')
  const [fu, setFu] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(LKPT[0][0])

  const unitOf = (id: string) => LKPT_PIC[id]?.unit || ''
  const jumlahUnit = (key: string) => LKPT.filter(([id]) => unitOf(id) === key).length

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase()
    return LKPT.filter(([id, tab, jud, ind, src, kolom, , panduan]) => {
      if (fu && unitOf(id) !== fu) return false
      return !qq || `${id} ${tab} ${jud} ${src} ${kolom} ${ind} ${panduan || ''}`.toLowerCase().includes(qq)
    })
  }, [q, fu])

  const lengkap = LKPT.filter(([id]) => data.lkpt[id]?.status === 'Lengkap').length

  // Susun daftar berurut panduan LKPT (kode L25–L29 = tabel baru panduan 2026), sisipkan pemisah setiap ganti unit.
  const rows: React.ReactNode[] = []
  let lastUnit: string | null = null
  let sepIx = 0
  for (const [id, tab, jud, ind, src, kolom, cat, panduan] of filtered) {
    const u = unitOf(id)
    if (u !== lastUnit) {
      const unit = lkptUnit(u)
      const total = unit ? jumlahUnit(unit.key) : 0
      rows.push(
        unit && (
          <div key={`sep-${u}-${sepIx++}`} className="lkpt-sep" style={{ ['--uc' as string]: unit.hex }} role="separator" aria-label={`Unit ${unit.nama}`}>
            <span className="sdot" aria-hidden="true" />
            <span className="sn">
              <b>{unit.nama}</b>
              <em>{unit.uraian}</em>
            </span>
            <span className="cnt">{total} tabel</span>
          </div>
        )
      )
      lastUnit = u
    }
    rows.push(
      <LkptRow key={id} id={id} tab={tab} jud={jud} ind={ind} src={src} kolom={kolom} cat={cat} panduan={panduan} open={open === id} onToggle={() => setOpen(o => (o === id ? null : id))} />
    )
  }

  return (
    <section role="tabpanel" style={{ gap: 12 }}>
      <div className="dcard" style={{ flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <input
            type="search"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Cari tabel (kode, judul, sumber)…"
            aria-label="Cari tabel LKPT"
            style={{ flex: '1 1 220px' }}
          />
          <span className="pill na">
            {lengkap}/{LKPT.length} Lengkap
          </span>
        </div>
        <div className="chips" aria-label="Filter unit penanggung jawab">
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>Unit pengisi:</span>
          <button type="button" className={`chip${!fu ? ' act' : ''}`} onClick={() => setFu(null)} aria-pressed={!fu}>
            Semua ({LKPT.length})
          </button>
          {LKPT_UNITS.map(u => (
            <button
              key={u.key}
              type="button"
              className="chip"
              style={{ ['--uc' as string]: u.hex }}
              onClick={() => setFu(fu === u.key ? null : u.key)}
              aria-pressed={fu === u.key}
            >
              {u.singkat} ({jumlahUnit(u.key)})
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows}
        {filtered.length === 0 && <div className="empty">Tidak ada tabel yang cocok dengan pencarian.</div>}
      </div>
    </section>
  )
}

function LkptRow({ id, tab, jud, ind, src, kolom, cat, panduan, open, onToggle }: { id: string; tab: string; jud: string; ind: string; src: string; kolom: string; cat: string; panduan?: string; open: boolean; onToggle: () => void }) {
  const { data, save, canWrite, showToast } = useStore()
  const stored = data.lkpt[id] || {}
  const spec = LKPT_GRID[id]
  const rw = canWrite('lkpt', id)
  const pic = LKPT_PIC[id]
  const unit = pic ? lkptUnit(pic.unit) : undefined
  const [d, setD] = useState<LkptData>(() => ({
    status: stored.status || 'Belum mulai',
    terisi: (stored.terisi ?? '') as number | '',
    file_url: stored.file_url || '',
    catatan: stored.catatan || '',
    bukti: cleanLinks(stored.bukti),
    ...muatIsian(id, spec, stored),
  }))
  const [dirty, setDirty] = useState(false)
  const mut = (p: Partial<LkptData>) => {
    if (!rw) return
    setD(prev => ({ ...prev, ...p }))
    setDirty(true)
  }

  const doSave = async (overBukti?: { nama: string; url: string }[]) =>
    save('lkpt', id, {
      ...d,
      terisi: d.terisi === '' ? '' : Math.max(0, Math.min(100, Number(d.terisi))),
      bukti: cleanLinks(overBukti ?? d.bukti),
    })

  /** Bukti hasil upload Drive: tambah ke draft + simpan langsung ke database. */
  const addDriveFile = async (e: { nama: string; url: string }) => {
    const next = [...d.bukti, e]
    setD(prev => ({ ...prev, bukti: next }))
    setDirty(true)
    await doSave(next)
  }

  /** Ganti file Drive pada baris ix (LinkEditor memindahkan file lama ke tempat sampah Drive). */
  const replaceDriveFile = async (ix: number, e: { nama: string; url: string }) => {
    const next = d.bukti.map((x, ix2) => (ix2 === ix ? { ...x, url: e.url } : x))
    setD(prev => ({ ...prev, bukti: next }))
    setDirty(true)
    return doSave(next)
  }

  /** Hapus baris bukti: daftar baru langsung disimpan ke database (LinkEditor lalu membuang file/folder Drive-nya). */
  const removeBukti = async (next: { nama: string; url: string }[]) => {
    setD(prev => ({ ...prev, bukti: next }))
    setDirty(true)
    return doSave(next)
  }

  // ==== Template Excel: unduh (berisi data saat ini) & unggah (isi grid + simpan + arsip ke Drive) ====
  const [xlBusy, setXlBusy] = useState<'unduh' | 'unggah' | null>(null)
  const xlRef = React.useRef<HTMLInputElement>(null)
  const unduhTemplate = async () => {
    if (!spec) return
    setXlBusy('unduh')
    try {
      const { buatTemplateLkpt } = await import('@/lib/lkpt-excel')
      const blob = await buatTemplateLkpt(id, jud, spec, { cells: d.cells || {}, rows: d.rows || [], bidang: d.bidang || '' }, semua)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `Template ${id} - ${jud}.xlsx`.replace(/[\\/:*?"<>|]/g, ' ')
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal membuat template')
    } finally {
      setXlBusy(null)
    }
  }
  const unggahExcel = async (f: File | undefined) => {
    if (xlRef.current) xlRef.current.value = ''
    if (!f || !spec || !rw) return
    setXlBusy('unggah')
    try {
      const { bacaTemplateLkpt } = await import('@/lib/lkpt-excel')
      const hasil = await bacaTemplateLkpt(f, id, spec, semua)
      const adaIsi =
        (d.rows || []).some(r => Object.values(r || {}).some(v => String(v ?? '').trim())) ||
        Object.values(d.cells || {}).some(r => Object.values(r || {}).some(v => String(v ?? '').trim()))
      if (adaIsi && !window.confirm(`Isi tabel ${id} di web akan diganti dengan isi file Excel (${hasil.ringkas}). Lanjutkan?`)) return
      // Arsipkan file Excel ke folder Drive tabel ini (link di "Link file tabel terisi").
      let fileUrl = d.file_url
      const up = await uploadDriveFile(f, id, `${id} - tabel terisi ${new Date().toISOString().slice(0, 10)}`)
      if (up.ok && up.file) fileUrl = up.file.url
      const next: LkptData = { ...d, cells: hasil.cells, rows: hasil.rows, bidang: spec.picker ? hasil.bidang : d.bidang, file_url: fileUrl }
      setD(next)
      setDirty(true)
      const ok = await save('lkpt', id, {
        ...next,
        terisi: next.terisi === '' ? '' : Math.max(0, Math.min(100, Number(next.terisi))),
        bukti: cleanLinks(next.bukti),
      })
      if (ok) {
        setDirty(false)
        setCadangan(null)
        showToast(`Excel ${id} dimuat & tersimpan — ${hasil.ringkas}${up.ok ? '' : ' (arsip ke Drive gagal: ' + (up.error || '') + ')'}`)
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal membaca Excel')
    } finally {
      setXlBusy(null)
    }
  }

  // ==== Kosongkan isian grid (cells/rows/bidang) — langsung tersimpan, bisa diurungkan ====
  // Bukti, catatan, status, link file & file di Drive TIDAK disentuh.
  const [cadangan, setCadangan] = useState<Pick<LkptData, 'cells' | 'rows' | 'bidang'> | null>(null)
  const [clearBusy, setClearBusy] = useState(false)
  const adaIsiGrid =
    (d.rows || []).some(r => Object.values(r || {}).some(v => String(v ?? '').trim())) ||
    Object.values(d.cells || {}).some(r => Object.values(r || {}).some(v => String(v ?? '').trim())) ||
    !!(d.bidang || '').trim()
  const simpanGrid = async (g: Pick<LkptData, 'cells' | 'rows' | 'bidang'>) => {
    const next: LkptData = { ...d, ...g }
    setD(next)
    setDirty(true)
    const ok = await save('lkpt', id, {
      ...next,
      terisi: next.terisi === '' ? '' : Math.max(0, Math.min(100, Number(next.terisi))),
      bukti: cleanLinks(next.bukti),
    })
    if (ok) setDirty(false)
    return ok
  }
  const kosongkan = async () => {
    if (!rw || !adaIsiGrid) return
    if (!window.confirm(`Kosongkan seluruh isian tabel ${id}?\n\nIsian grid langsung tersimpan kosong. Bukti, catatan, status, dan file di Drive tidak dihapus. Bisa diurungkan lewat tombol "Urungkan" selama halaman belum dimuat ulang.`)) return
    setClearBusy(true)
    try {
      const lama = { cells: d.cells || {}, rows: d.rows || [], bidang: d.bidang || '' }
      if (await simpanGrid({ cells: {}, rows: [], bidang: '' })) {
        setCadangan(lama)
        showToast(`Isian tabel ${id} dikosongkan ✓`)
      }
    } finally {
      setClearBusy(false)
    }
  }
  const urungkan = async () => {
    if (!cadangan) return
    setClearBusy(true)
    try {
      if (await simpanGrid(cadangan)) {
        setCadangan(null)
        showToast(`Isian tabel ${id} dikembalikan ✓`)
      }
    } finally {
      setClearBusy(false)
    }
  }

  // ==== Hitungan otomatis: kolom antartabel memakai isian tabel lain yang SUDAH TERSIMPAN ====
  const isiGrid: IsiGrid = { cells: d.cells || {}, rows: d.rows || [], bidang: d.bidang || '' }
  const semua = open ? { ...semuaIsian(data.lkpt), [id]: isiGrid } : {}
  const indikator = open ? hitungIndikator(id, semua) : []
  const kolomTren = spec?.columns.find(c => c.hitung?.jenis === 'turun')?.hitung
  const tren = kolomTren?.jenis === 'turun' ? kolomTren.objek : ''
  const masalah = open && spec ? periksaIsian(spec, isiGrid, semua) : []
  const manual = open && spec ? periksaManual(spec, isiGrid, semua) : null

  const pct = Number(d.terisi ?? 0) || 0

  return (
    <details className="acc acc-lkpt" open={open} onToggle={e => { const t = e.currentTarget.open; if (t !== open) onToggle() }}>
      <summary>
        <span className="t">{id} · {tab}</span>
        <span className="n">
          {jud}
          <small>
            Butir LED {ind}
            {panduan ? ` (indikator ${panduan} di panduan LKPT)` : ''} · {src}
          </small>
        </span>
        {unit && (
          <span className="uchip" style={{ ['--uc' as string]: unit.hex }} title={`Unit penanggung jawab: ${unit.nama}`}>
            {unit.singkat}
          </span>
        )}
        <span className="mini" aria-hidden="true">
          <i style={{ width: `${pct}%` }} />
        </span>
        <StatusPill s={d.status} />
      </summary>
      <div className="fbody fbody-v">
        <div className="ask">
          <div>
            <span className="lbl">Kolom yang diminta</span>
            <p>{kolom}</p>
          </div>
          <div>
            <span className="lbl">Ketentuan</span>
            <p>{cat}</p>
          </div>
          {((spec?.rumus?.length || 0) > 0 || indikator.length > 0) && (
            <div className="lkpt-rumus">
              <span className="lbl">Rumus hitungan</span>
              <p>Angka dalam kurung adalah nomor kolom tabel. Kolom bertanda “otomatis” tidak perlu diisi.</p>
              <dl>
                {(spec?.rumus || []).map(r => (
                  <div key={r.hasil}>
                    <dt>{r.hasil}</dt>
                    <dd>
                      <b>= {r.rumus}</b>
                      {r.ket && <span>{r.ket}</span>}
                      <small>Sumber: {r.sumber}</small>
                    </dd>
                  </div>
                ))}
                {indikator.map(r => (
                  <div key={r.kode}>
                    <dt>
                      {r.kode} <span>{r.nama}</span>
                    </dt>
                    <dd>
                      <b>= {r.rumus}</b>
                      {r.ambang && <span>Ambang Unggul: {r.ambang}</span>}
                      <small>Sumber: {r.sumber}</small>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <div className="row2">
            <div>
              <span className="lbl">Sumber</span>
              <p style={{ fontSize: 13 }}>{src}</p>
            </div>
            <div>
              <span className="lbl">Lokasi di LKPT</span>
              <p className="mono" style={{ fontSize: 13 }}>{tab}</p>
            </div>
          </div>
          {unit && (
            <div className="picline" style={{ ['--uc' as string]: unit.hex }}>
              <b>Unit penanggung jawab: {unit.nama}</b>
              {pic?.pendukung && <span> · unit pendukung data: {pic.pendukung}</span>}
              {pic?.ket && <em>{pic.ket}</em>}
            </div>
          )}
        </div>
        <div className="fill">
          {spec && (
            <div className="field">
              <FieldLabel>Isian kolom tabel · format Panduan Penyusunan LKPT (PerBAN-PT 19/2026)</FieldLabel>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '4px 0 8px' }}>
                <button
                  type="button"
                  className="btn"
                  style={{ background: '#15803d', borderColor: '#15803d', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  disabled={!!xlBusy}
                  onClick={() => void unduhTemplate()}
                  title="Unduh template Excel tabel ini (berisi data yang sudah tersimpan) untuk diisi di Excel"
                >
                  {xlBusy === 'unduh' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                  Unduh template Excel {id}
                </button>
                {rw && (
                  <button
                    type="button"
                    className="btn"
                    style={{ background: '#1d4ed8', borderColor: '#1d4ed8', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    disabled={!!xlBusy}
                    onClick={() => xlRef.current?.click()}
                    title="Unggah template Excel yang sudah diisi — isi tabel di web diganti, langsung tersimpan, file Excel diarsipkan ke Drive"
                  >
                    {xlBusy === 'unggah' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                    {xlBusy === 'unggah' ? 'Memuat Excel…' : 'Unggah Excel'}
                  </button>
                )}
                {rw && (
                  <button
                    type="button"
                    className="btn"
                    style={{ background: '#b91c1c', borderColor: '#b91c1c', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    disabled={!!xlBusy || clearBusy || !adaIsiGrid}
                    onClick={() => void kosongkan()}
                    title={adaIsiGrid ? 'Kosongkan seluruh isian tabel ini (langsung tersimpan, bisa diurungkan)' : 'Tabel sudah kosong'}
                  >
                    {clearBusy && !cadangan ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eraser className="h-4 w-4" />}
                    Kosongkan data
                  </button>
                )}
                {rw && cadangan && (
                  <button
                    type="button"
                    className="btn ghost"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    disabled={clearBusy}
                    onClick={() => void urungkan()}
                    title="Kembalikan isian tabel seperti sebelum dikosongkan"
                  >
                    {clearBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                    Urungkan
                  </button>
                )}
                <input
                  ref={xlRef}
                  type="file"
                  hidden
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={e => void unggahExcel(e.target.files?.[0])}
                />
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Isi di Excel lalu unggah kembali — kolom & baris mengikuti tabel di bawah.
                </span>
              </div>
              {tren && (
                <div className="lkpt-tanda">
                  <b>Cara membaca kolom persentase penurunan</b>
                  <ul>
                    <li>
                      <span>22,5%</span> <Arah nilai="22,5%" /> Tanpa tanda minus: jumlah {tren} rata-rata <b>berkurang</b> tiap tahun. Contoh 100 → 80 → 60.
                    </li>
                    <li>
                      <span>-10%</span> <Arah nilai="-10%" /> Dengan tanda minus: jumlah {tren} rata-rata <b>bertambah</b> tiap tahun. Contoh 100 → 110 → 121.
                    </li>
                    <li>
                      <span>0%</span> <Arah nilai="0" /> Rata-rata tidak berubah.
                    </li>
                  </ul>
                  <p>Tanda minus bukan kesalahan, jadi jangan dihapus saat menyalin ke LKPT. Kolom ini mengukur penurunan, sehingga kenaikan ditulis minus. Ambang Unggul (di bawah 20%) berlaku untuk hasil tingkat PT di bawah tabel, bukan untuk tiap prodi.</p>
                </div>
              )}
              <LkptGrid
                spec={spec}
                cells={d.cells || {}}
                rows={d.rows || []}
                bidang={d.bidang || ''}
                disabled={!rw}
                lain={semua}
                onCells={c => mut({ cells: c })}
                onRows={r => mut({ rows: r })}
                onBidang={b => mut({ bidang: b })}
              />
              {masalah.length > 0 && (
                <div className="lkpt-cek" role="status">
                  <b>Periksa isian ini:</b>
                  <ul>
                    {masalah.slice(0, 8).map(m => (
                      <li key={m}>{m}</li>
                    ))}
                    {masalah.length > 8 && <li>… dan {masalah.length - 8} lainnya.</li>}
                  </ul>
                </div>
              )}
              {manual && manual.beda.length > 0 && (
                <div className="lkpt-cek" role="status">
                  <b>Isian manual lama berbeda dari hasil hitungan:</b>
                  <ul>
                    {manual.beda.map(m => (
                      <li key={m.lokasi}>
                        {m.lokasi}: dulu diisi {m.lama}, hasil hitungan {m.hasil}
                      </li>
                    ))}
                  </ul>
                  <p>Tabel menampilkan hasil hitungan. Periksa angka rinciannya; bila sudah benar, hapus isian lama.</p>
                  {rw && (
                    <button type="button" className="btn ghost" onClick={() => mut({ cells: manual.bersih.cells, rows: manual.bersih.rows })}>
                      Rincian sudah benar, hapus isian lama
                    </button>
                  )}
                </div>
              )}
              {indikator.length > 0 && (
                <div className="lkpt-hasil" aria-label="Hasil hitungan indikator">
                  {indikator.map(r => (
                    <div key={r.kode} className={r.ok === undefined ? '' : r.ok ? 'ok' : 'no'}>
                      <span className="k">{r.kode}</span>
                      <b>
                        {r.nilai || '—'}
                        {r.tren && r.nilai && <Arah nilai={r.nilai} />}
                      </b>
                      {r.ambang && (
                        <span>
                          Ambang Unggul {r.ambang}
                          {r.ok === undefined ? '' : r.ok ? ' · terpenuhi' : ' · belum terpenuhi'}
                        </span>
                      )}
                      {r.ket && <small>{r.ket}</small>}
                    </div>
                  ))}
                </div>
              )}
              <ArsipLama id={id} arsip={d.arsip} />
            </div>
          )}
          <div className="row2" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <label className="field">
              <FieldLabel>Status</FieldLabel>
              <select value={d.status} onChange={e => mut({ status: e.target.value })} disabled={!rw} aria-label="Status tabel">
                {ST_LKPT_OPTIONS.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <FieldLabel>Keterisian (%)</FieldLabel>
              <input
                type="number"
                min={0}
                max={100}
                step={5}
                value={d.terisi}
                disabled={!rw}
                onChange={e => mut({ terisi: e.target.value === '' ? '' : Math.max(0, Math.min(100, +e.target.value)) })}
              />
            </label>
          </div>
          <label className="field">
            <FieldLabel>Link file tabel terisi (Excel/PD Dikti)</FieldLabel>
            <input type="url" value={d.file_url} disabled={!rw} placeholder="https://…" onChange={e => mut({ file_url: e.target.value.trim() })} />
          </label>
          <label className="field">
            <FieldLabel>Catatan</FieldLabel>
            <FieldHint>Mis. tanggal tarik data, sumber yang masih menunggu, atau catatan verifikasi.</FieldHint>
            <textarea value={d.catatan} disabled={!rw} onChange={e => mut({ catatan: e.target.value })} rows={2} />
          </label>
          <div className="field">
            <FieldLabel>Link bukti pendukung</FieldLabel>
            <BuktiUpload
              target={id}
              hint={rw ? 'File langsung masuk ke folder tabel ini di Google Drive APT UNITA 2027' : ''}
              disabled={!rw}
              onAdd={addDriveFile}
            />
            <LinkEditor
              links={d.bukti}
              target={id}
              onAdd={addDriveFile}
              onReplace={replaceDriveFile}
              onRemove={removeBukti}
              disabled={!rw}
              setLinks={l => mut({ bukti: l })}
            />
          </div>
        </div>
      </div>
      <SaveBar path={`lkpt/${id}`} dirty={dirty} onDirtyChange={setDirty} onSave={doSave} storedAt={stored.diubah_pada} storedBy={stored.diubah_oleh} canEdit={rw} />
    </details>
  )
}

/**
 * Isian format lama (panduan 2025) yang tidak bisa dipindah otomatis: tampil baca-saja sebagai
 * rujukan pengisian tabel baru. Mencakup tabel yang susunannya berubah dan tabel yang dihapus panduan.
 */
function ArsipLama({ id, arsip }: { id: string; arsip?: LkptData['arsip'] }) {
  const { data } = useStore()
  const daftar = Object.entries(LKPT_ARSIP)
    .filter(([, a]) => a.ke === id)
    .map(([kode, a]) => {
      const lama = kode === id ? undefined : data.lkpt[kode]
      const isi = kode === id ? arsip : lama
      return { kode, a, isi, catatan: lama?.catatan || '', links: [...(lama?.file_url ? [{ nama: 'File tabel terisi', url: lama.file_url }] : []), ...cleanLinks(lama?.bukti)] }
    })
    .filter(x => gridBerisi(x.isi) || x.isi?.bidang || x.catatan || x.links.length)
  if (!daftar.length) return null
  return (
    <>
      {daftar.map(({ kode, a, isi, catatan, links }) => (
        <details key={kode} className="lkpt-arsip">
          <summary>
            Isian format lama tersimpan: {kode} · {a.nama}
          </summary>
          <p>Susunan tabel berubah pada panduan 2026. Isian lama di bawah hanya untuk dibaca — salin yang masih relevan ke tabel di atas, lalu periksa lagi status tabel ini.</p>
          <LkptGrid spec={a.grid} cells={isi?.cells || {}} rows={isi?.rows || []} bidang={isi?.bidang || ''} disabled onCells={() => {}} onRows={() => {}} onBidang={() => {}} />
          {catatan && <p>Catatan: {catatan}</p>}
          {links.length > 0 && (
            <ul>
              {links.map((l, i) => (
                <li key={i}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer">
                    {l.nama || l.url}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </details>
      ))}
    </>
  )
}

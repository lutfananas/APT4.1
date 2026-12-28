/**
 * Template Excel per tabel LKPT (27 tabel) — unduh & unggah.
 * Template mengikuti grid resmi di web (header bergrup dua tingkat, baris tetap/dinamis,
 * sel abu tidak dipakai, baris Jumlah). Sheet tersembunyi `_kunci` menyimpan kode tabel
 * agar file yang diunggah dipastikan cocok dengan tabelnya.
 * Kolom & baris hitungan ditulis sebagai rumus Excel hidup; saat diunggah, web menghitung ulang sendiri.
 * exceljs dimuat dinamis (hanya saat tombol dipakai) agar halaman tetap ringan.
 */
import type { LkptGridSpec, LkptHitung } from './accreditation'
import { FOOT_KEY, hitungAngka, hitungPenutup, LABEL_KEY, nomorKolom, parseAngka, periksaManual, type IsiLain } from './lkpt-hitung'

const META = '_kunci'
const PENANDA = 'APTUNITA-LKPT'
const HEAD_ROW = 5
const OTOMATIS = '(otomatis)'
const ABU = 'FFD9D9D9'
const KEPALA = 'FFDCE6F1'
const HITUNG = 'FFEEF4FF'

export interface IsiLkpt {
  cells: Record<string, Record<string, string>>
  rows: Record<string, string>[]
  bidang: string
}

const colLetter = (n: number) => {
  let s = ''
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

/** Kolom data mulai dari kolom ke- (1-based): No. (+ kolom label pada mode fixed). */
const kolomAwal = (spec: LkptGridSpec) => (spec.mode === 'fixed' ? 3 : 2)

/** Isian angka murni → bilangan (agar rumus Excel bisa membacanya); selain itu teks apa adanya, kosong → null. */
function nilaiExcel(v: string, angka: boolean, persen = false): string | number | null {
  const t = (v || '').trim()
  if (!t) return null
  return angka && /^-?(\d+([.,]\d+)?|\d{1,3}(\.\d{3})+(,\d+)?)$/.test(t) ? parseAngka(t, !persen) : v
}

/** Rumus Excel satu sel kolom hitungan; `ref` = alamat sel kolom lain pada baris yang sama. */
function rumusSel(h: LkptHitung, ref: (k: string) => string): string | null {
  if (h.jenis === 'jumlah') {
    const a = h.dari.map(ref).join(',')
    return `IF(COUNT(${a})=0,"",SUM(${a}))`
  }
  if (h.jenis === 'persen' || h.jenis === 'rasio') {
    const [a, b] = [ref(h.atas), ref(h.bawah)]
    return `IF(COUNT(${a},${b})<2,"",IFERROR(${a}/${b}${h.jenis === 'persen' ? '*100' : ''},""))`
  }
  if (h.jenis === 'turun') {
    const v = h.dari.map(ref)
    const ubah = v.slice(1).map((x, i) => `(${x}-${v[i]})/${v[i]}`)
    return `IF(COUNT(${v.join(',')})<${v.length},"",IFERROR(-(${ubah.join('+')})/${ubah.length}*100,""))`
  }
  return null
}
const FORMAT: Record<string, string> = { persen: '0.00"%"', turun: '0.00"% (turun)";-0.00"% (naik)";0"% (tetap)"', rasio: '"1 : "0.00' }

/** Buat file template (.xlsx) berisi data tersimpan saat ini — siap diisi lalu diunggah kembali. */
export async function buatTemplateLkpt(id: string, judul: string, spec: LkptGridSpec, isi: IsiLkpt, lain: IsiLain = {}): Promise<Blob> {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'APT UNITA'
  wb.calcProperties.fullCalcOnLoad = true
  const ws = wb.addWorksheet(id, {
    views: [{ state: 'frozen', ySplit: HEAD_ROW + 1 }],
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  const meta = wb.addWorksheet(META)
  meta.state = 'veryHidden'
  meta.getCell('A1').value = PENANDA
  meta.getCell('B1').value = id
  meta.getCell('C1').value = spec.versi || 'v1'

  const c0 = kolomAwal(spec)
  const cols = spec.columns
  const tipis = { style: 'thin' as const, color: { argb: 'FF9E9E9E' } }
  const garis = { top: tipis, left: tipis, bottom: tipis, right: tipis }

  ws.getCell('A1').value = `${id} · ${judul}`
  ws.getCell('A1').font = { bold: true, size: 13 }
  ws.getCell('A2').value =
    'Isi sel putih saja. Sel abu tidak dipakai, sel biru dihitung otomatis. Jangan ubah judul kolom, urutan/nama baris, atau nama sheet. ' +
    (spec.mode === 'dynamic' ? 'Baris boleh ditambah di atas baris Jumlah (bila ada). ' : '') +
    'Simpan, lalu unggah di web: Tabel LKPT → ' + id + ' → Unggah Excel.'
  ws.getCell('A2').font = { italic: true, size: 9, color: { argb: 'FF555555' } }

  if (spec.picker) {
    ws.getCell('A3').value = spec.picker.label
    ws.getCell('A3').font = { bold: true }
    const v = ws.getCell(colLetter(c0) + '3')
    v.value = isi.bidang || ''
    v.border = garis
    spec.picker.options.forEach((o, i) => (meta.getCell(`D${i + 1}`).value = o))
    v.dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`${META}!$D$1:$D$${spec.picker.options.length}`],
    }
    ws.mergeCells(3, 1, 3, c0 - 1)
  }

  // ---- nomor kolom panduan (baris di atas header; tidak dibaca saat unggah) ----
  const nomor = nomorKolom(spec)
  if (nomor) {
    const isiNo = [nomor.no, ...(spec.mode === 'fixed' ? [nomor.label] : []), ...nomor.cols]
    isiNo.forEach((t, i) => {
      const cell = ws.getCell(HEAD_ROW - 1, i + 1)
      cell.value = t
      cell.font = { size: 8, color: { argb: 'FF777777' } }
      cell.alignment = { horizontal: 'center' }
    })
  }

  // ---- header dua tingkat ----
  const H = HEAD_ROW
  const kepala = (r: number, c: number, v: string) => {
    const cell = ws.getCell(r, c)
    cell.value = v
    cell.font = { bold: true, size: 10 }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: KEPALA } }
    cell.border = garis
  }
  kepala(H, 1, 'No.')
  kepala(H + 1, 1, '')
  ws.mergeCells(H, 1, H + 1, 1)
  if (spec.mode === 'fixed') {
    kepala(H, 2, spec.firstCol || '')
    kepala(H + 1, 2, '')
    ws.mergeCells(H, 2, H + 1, 2)
  }
  for (let i = 0; i < cols.length; ) {
    const g = cols[i].group
    let j = i
    while (j + 1 < cols.length && g && cols[j + 1].group === g) j++
    if (g) {
      for (let k = i; k <= j; k++) {
        kepala(H, c0 + k, g)
        kepala(H + 1, c0 + k, cols[k].label)
      }
      if (j > i) ws.mergeCells(H, c0 + i, H, c0 + j)
    } else {
      kepala(H, c0 + i, cols[i].label)
      kepala(H + 1, c0 + i, '')
      ws.mergeCells(H, c0 + i, H + 1, c0 + i)
    }
    i = j + 1
  }
  ws.getRow(H).height = 30
  ws.getRow(H + 1).height = 30
  ws.getColumn(1).width = 5
  if (spec.mode === 'fixed') ws.getColumn(2).width = 38
  cols.forEach((c, k) => (ws.getColumn(c0 + k).width = Math.max(c.num ? 10 : 18, Math.round((c.w || 0) / 7))))

  const isiSel = (r: number, c: number, v: string, abu = false, angka = false, persen = false) => {
    const cell = ws.getCell(r, c)
    cell.value = abu ? null : nilaiExcel(v, angka, persen)
    cell.border = garis
    cell.alignment = { vertical: 'top', wrapText: true }
    if (abu) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ABU } }
  }

  const alamat = (rr: number) => (k: string) => colLetter(c0 + cols.findIndex(c => c.key === k)) + rr
  /** Isi satu sel kolom data: rumus bila kolom hitungan, selain itu nilai isian. */
  const isiKolom = (rr: number, k: number, baris: Record<string, string> | undefined, off = false) => {
    const col = cols[k]
    const v = baris?.[col.key] || ''
    const f = !off && col.hitung ? rumusSel(col.hitung, alamat(rr)) : null
    const n = col.hitung ? hitungAngka(spec, baris, col.key, lain) : NaN
    if (f && !(Number.isNaN(n) && v)) {
      isiSel(rr, c0 + k, '')
      const cell = ws.getCell(rr, c0 + k)
      cell.value = { formula: f, result: Number.isNaN(n) ? '' : n }
      cell.numFmt = FORMAT[col.hitung!.jenis] || 'General'
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HITUNG } }
    } else isiSel(rr, c0 + k, Number.isNaN(n) ? v : String(n), off, !!col.num || !!tickKeys.has(col.key), col.persen)
  }
  const tickKeys = new Set(Object.entries(spec.footer?.calc || {}).filter(([, v]) => v === 'centang').map(([k]) => k))

  // ---- badan tabel ----
  const tagMap = new Map<string, string>()
  for (const t of spec.cellTags || []) tagMap.set(`${t.row}|${t.col}`, t.tag)
  let r = H + 2
  if (spec.mode === 'fixed') {
    ;(spec.rows || []).forEach((rd, i) => {
      isiSel(r, 1, String(i + 1))
      isiSel(r, 2, rd.isian ? isi.cells[rd.key]?.[LABEL_KEY] || '' : rd.label)
      if (rd.isian) ws.getCell(r, 2).note = 'Tulis sendiri nama jenis lainnya'
      ws.getCell(r, 2).font = { bold: true }
      cols.forEach((c, k) => {
        const off = (rd.disable || []).includes(c.key)
        isiKolom(r, k, isi.cells[rd.key], off)
        const tag = tagMap.get(`${rd.key}|${c.key}`) || (c.key === (spec.tagCol || 'jumlah') && rd.tag ? rd.tag : '')
        if (tag && !off) ws.getCell(r, c0 + k).note = `Penanda resmi: ${tag}`
      })
      r++
    })
  } else {
    const ada = isi.rows.filter(x => Object.values(x || {}).some(v => String(v ?? '').trim()))
    const total = Math.max(ada.length + 20, spec.minRows || 3, 30)
    for (let i = 0; i < total; i++) {
      isiSel(r, 1, String(i + 1))
      cols.forEach((_, k) => isiKolom(r, k, ada[i]))
      r++
    }
  }

  // ---- baris penutup (Jumlah/Total) ----
  const f = spec.footer
  if (f) {
    const label = f.label || 'Jumlah'
    isiSel(r, 1, label)
    ws.getCell(r, 1).font = { bold: true }
    if (c0 > 2) ws.mergeCells(r, 1, r, c0 - 1)
    cols.forEach((c, k) => {
      const manual = f.editable?.includes(c.key)
      const tag = f.cells?.[c.key]
      const calc = f.calc?.[c.key]
      isiSel(r, c0 + k, manual ? isi.cells[FOOT_KEY]?.[c.key] || '' : '', !manual)
      const cell = ws.getCell(r, c0 + k)
      if (!manual && calc) {
        const rentang = (key: string) => `${alamat(H + 2)(key)}:${alamat(r - 1)(key)}`
        const x = rentang(c.key)
        const n = parseAngka(hitungPenutup(spec, isi, c.key, lain), false)
        cell.value = {
          formula:
            typeof calc === 'object'
              ? `IFERROR(SUM(${rentang(calc.rasio[0])})/SUM(${rentang(calc.rasio[1])})*100,"")`
              : calc === 'centang'
                ? `IF(COUNTA(${x})=0,"",SUM(${x})+SUMPRODUCT(ISTEXT(${x})${['', '-', '–', 'tidak', 'tdk'].map(t => `*(LOWER(TRIM(${x}))<>"${t}")`).join('')}))`
                : `IF(COUNT(${x})=0,"",${calc === 'avg' ? 'AVERAGE' : 'SUM'}(${x}))`,
          result: Number.isNaN(n) ? '' : n,
        }
        if (typeof calc === 'object' || calc === 'avg') cell.numFmt = FORMAT.persen
        cell.font = { bold: true }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HITUNG } }
      }
      if (tag) cell.note = `Penanda resmi: ${tag}`
    })
  }
  ws.getCell(r + 2, 1).value = `Kolom: ${cols.map(c => (c.group ? `${c.group} – ` : '') + c.label).join(' | ')}`
  ws.getCell(r + 2, 1).font = { size: 8, color: { argb: 'FF888888' } }
  ;(spec.rumus || []).forEach((x, i) => {
    const cell = ws.getCell(r + 3 + i, 1)
    cell.value = `Rumus ${x.hasil}: ${x.rumus}. ${x.ket ? `${x.ket} ` : ''}(Sumber: ${x.sumber})`
    cell.font = { size: 9, color: { argb: 'FF555555' } }
  })

  const buf = await wb.xlsx.writeBuffer()
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** Teks sel apa adanya (angka/rumus → nilai tampil), dirapikan. */
function teks(cell: { text?: string; value?: unknown; numFmt?: string }): string {
  const v = cell.value as { result?: unknown } | number | null | undefined
  const n = typeof v === 'number' ? v : typeof v === 'object' && v && typeof v.result === 'number' ? v.result : null
  if (n !== null) {
    // Koma desimal agar tidak tertukar dengan titik ribuan; sel berformat persen: 0,24 → 24%.
    const p = /%/.test((cell.numFmt || '').replace(/"[^"]*"/g, ''))
    return String(+(p ? n * 100 : n).toFixed(10)).replace('.', ',') + (p ? '%' : '')
  }
  let t = ''
  try {
    t = cell.text ?? ''
  } catch {
    t = cell.value == null ? '' : String(cell.value)
  }
  return String(t).replace(/\r\n?/g, '\n').trim()
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Baca file template terisi → isi grid. Melempar Error berisi pesan yang ramah bila file
 * bukan template tabel ini.
 */
export async function bacaTemplateLkpt(
  file: File,
  id: string,
  spec: LkptGridSpec,
  lain: IsiLain = {},
): Promise<IsiLkpt & { ringkas: string }> {
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Gunakan file .xlsx dari tombol "Unduh template Excel"')
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.load(await file.arrayBuffer())
  } catch {
    throw new Error('File Excel tidak dapat dibaca (rusak atau bukan .xlsx)')
  }
  const meta = wb.getWorksheet(META)
  const kode = meta ? teks(meta.getCell('B1')) : ''
  if (!meta || teks(meta.getCell('A1')) !== PENANDA) throw new Error('File ini bukan template LKPT dari web — unduh template tabel ini dulu')
  if (kode !== id) throw new Error(`File ini template tabel ${kode}, bukan ${id}`)
  if (spec.versi && teks(meta.getCell('C1')) !== spec.versi)
    throw new Error(`Template ${id} ini format lama. Unduh template baru (Panduan LKPT ${spec.versi}), salin isinya, lalu unggah kembali`)
  const ws = wb.getWorksheet(id) || wb.worksheets.find(w => w.name !== META)
  if (!ws) throw new Error('Sheet tabel tidak ditemukan')

  const c0 = kolomAwal(spec)
  const cols = spec.columns
  // Pastikan judul kolom tidak digeser (cek baris header kedua / pertama).
  cols.forEach((c, k) => {
    const h1 = norm(teks(ws.getCell(HEAD_ROW, c0 + k)))
    const h2 = norm(teks(ws.getCell(HEAD_ROW + 1, c0 + k)))
    const want = norm(c.label)
    if (h1 !== want && h2 !== want) throw new Error(`Judul kolom berubah/bergeser di kolom ${colLetter(c0 + k)} (seharusnya "${c.label}")`)
  })

  /** Nilai sel isian; sel rumus pada kolom hitungan dilewati karena web menghitung ulang. */
  const baca = (rr: number, k: number) => {
    const cell = ws.getCell(rr, c0 + k)
    const v = cols[k].hitung && cell.formula ? '' : teks(cell)
    return v === OTOMATIS ? '' : v
  }

  const cells: IsiLkpt['cells'] = {}
  const rows: IsiLkpt['rows'] = []
  const footLabel = spec.footer ? norm(spec.footer.label || 'Jumlah') : null
  let r = HEAD_ROW + 2
  let terisi = 0

  if (spec.mode === 'fixed') {
    const defs = spec.rows || []
    // Cocokkan baris berdasar label kolom B (tahan pergeseran), cadangan: urutan.
    const peta = new Map<string, number>()
    for (let rr = r; rr <= ws.rowCount; rr++) {
      const lb = norm(teks(ws.getCell(rr, 2)))
      if (lb && !peta.has(lb)) peta.set(lb, rr)
    }
    defs.forEach((rd, i) => {
      const rr = (rd.isian ? undefined : peta.get(norm(rd.label))) ?? r + i
      const o: Record<string, string> = {}
      if (rd.isian) {
        // Baris jenis lainnya: template lama belum memilikinya — abaikan bila baris itu bukan baris isian.
        if (teks(ws.getCell(rr, 1)) !== String(i + 1)) return
        const nama = teks(ws.getCell(rr, 2))
        if (nama) o[LABEL_KEY] = nama
      }
      cols.forEach((c, k) => {
        if ((rd.disable || []).includes(c.key)) return
        const v = baca(rr, k)
        if (v) {
          o[c.key] = v
          terisi++
        }
      })
      cells[rd.key] = o
    })
    r += defs.length
  } else {
    for (; r <= ws.rowCount; r++) {
      const a = norm(teks(ws.getCell(r, 1)))
      if (footLabel && a === footLabel) break
      if (a.startsWith('kolom:')) break
      const o: Record<string, string> = {}
      cols.forEach((c, k) => {
        const v = baca(r, k)
        if (v) o[c.key] = v
      })
      if (Object.keys(o).length) {
        rows.push(o)
        terisi++
      }
    }
  }

  // Isian manual baris penutup.
  if (spec.footer?.editable?.length) {
    let fr = -1
    for (let rr = HEAD_ROW + 2; rr <= ws.rowCount; rr++) if (norm(teks(ws.getCell(rr, 1))) === footLabel) fr = rr
    if (fr > 0) {
      const o: Record<string, string> = {}
      cols.forEach((c, k) => {
        if (!spec.footer!.editable!.includes(c.key)) return
        const v = teks(ws.getCell(fr, c0 + k))
        if (v) o[c.key] = v
      })
      cells[FOOT_KEY] = o
    }
  }

  let bidang = ''
  if (spec.picker) {
    bidang = teks(ws.getCell(colLetter(c0) + '3'))
    if (bidang && !spec.picker.options.includes(bidang)) throw new Error(`Pilihan "${spec.picker.label}" tidak dikenal: ${bidang}`)
  }

  const ringkas =
    spec.mode === 'fixed' ? `${terisi} sel terisi pada ${(spec.rows || []).length} baris` : `${rows.length} baris data`
  // Total yang diketik manual hanya disimpan bila berbeda dari hitungan, agar web dapat menandainya.
  const { beda, bersih } = periksaManual(spec, { cells, rows, bidang }, lain)
  return { ...(beda.length ? { cells, rows } : { cells: bersih.cells, rows: bersih.rows }), bidang, ringkas }
}

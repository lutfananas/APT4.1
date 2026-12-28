/**
 * Template Excel per tabel LKPT (27 tabel) — unduh & unggah.
 * Template mengikuti grid resmi di web (header bergrup dua tingkat, baris tetap/dinamis,
 * sel abu tidak dipakai, baris Jumlah). Sheet tersembunyi `_kunci` menyimpan kode tabel
 * agar file yang diunggah dipastikan cocok dengan tabelnya.
 * exceljs dimuat dinamis (hanya saat tombol dipakai) agar halaman tetap ringan.
 */
import type { LkptGridSpec } from './accreditation'
import { LABEL_KEY, nomorKolom } from './lkpt-hitung'

export const FOOT_KEY = '__footer__'
const META = '_kunci'
const PENANDA = 'APTUNITA-LKPT'
const HEAD_ROW = 5
const OTOMATIS = '(otomatis)'
const ABU = 'FFD9D9D9'
const KEPALA = 'FFDCE6F1'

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

/** Buat file template (.xlsx) berisi data tersimpan saat ini — siap diisi lalu diunggah kembali. */
export async function buatTemplateLkpt(id: string, judul: string, spec: LkptGridSpec, isi: IsiLkpt): Promise<Blob> {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'APT UNITA'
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
    'Isi sel putih saja. Sel abu tidak dipakai. Jangan ubah judul kolom, urutan/nama baris, atau nama sheet. ' +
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

  const isiSel = (r: number, c: number, v: string, abu = false) => {
    const cell = ws.getCell(r, c)
    cell.value = abu ? null : v
    cell.border = garis
    cell.alignment = { vertical: 'top', wrapText: true }
    if (abu) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ABU } }
  }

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
        isiSel(r, c0 + k, isi.cells[rd.key]?.[c.key] || '', off)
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
      cols.forEach((c, k) => isiSel(r, c0 + k, ada[i]?.[c.key] || ''))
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
      isiSel(r, c0 + k, manual ? isi.cells[FOOT_KEY]?.[c.key] || '' : '', !manual)
      if (!manual && f.calc?.[c.key]) {
        const cell = ws.getCell(r, c0 + k)
        cell.value = OTOMATIS
        cell.font = { italic: true, size: 8, color: { argb: 'FF777777' } }
      }
      if (tag && manual) ws.getCell(r, c0 + k).note = `Penanda resmi: ${tag}`
    })
  }
  ws.getCell(r + 2, 1).value = `Kolom: ${cols.map(c => (c.group ? `${c.group} – ` : '') + c.label).join(' | ')}`
  ws.getCell(r + 2, 1).font = { size: 8, color: { argb: 'FF888888' } }

  const buf = await wb.xlsx.writeBuffer()
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** Teks sel apa adanya (angka/rumus → nilai tampil), dirapikan. */
function teks(cell: { text?: string; value?: unknown }): string {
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
        const v = teks(ws.getCell(rr, c0 + k))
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
        const v = teks(ws.getCell(r, c0 + k))
        if (v && v !== OTOMATIS) o[c.key] = v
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
  return { cells, rows, bidang, ringkas }
}

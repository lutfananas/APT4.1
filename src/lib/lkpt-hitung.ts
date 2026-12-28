/**
 * Logika murni tabel LKPT (tanpa React): kolom hitungan, baris penutup, pemeriksaan isian, penomoran kolom,
 * dan pemindahan isian format lama → format Panduan LKPT PerBAN-PT 19/2026.
 */
import type { LkptCol, LkptGridSpec } from './accreditation'

export interface IsiGrid {
  cells: Record<string, Record<string, string>>
  rows: Record<string, string>[]
  bidang: string
}

/** Kunci sel penyimpan nama baris yang ditulis pengguna (baris "…" pada panduan). */
export const LABEL_KEY = '__label'

/**
 * Angka terakhir pada isian ("NA1 = 12" → 12). Koma = desimal.
 * `ribuan`: titik berkelompok tiga digit dibaca pemisah ribuan ("2.500" → 2500); matikan untuk persentase.
 */
export function parseAngka(v: unknown, ribuan = true): number {
  const m = String(v ?? '').match(/-?\d+(?:[.,]\d+)*/g)
  if (!m) return NaN
  const t = m[m.length - 1]
  if (t.includes(',')) return parseFloat(t.replace(/\./g, '').replace(',', '.'))
  if (ribuan && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) return parseFloat(t.replace(/\./g, ''))
  return parseFloat(t)
}

/** Nilai satu sel kolom bertanda √: angka → angkanya; tanda apa pun → 1; kosong/"-"/"tidak" → 0. */
function nilaiCentang(v: unknown): number {
  const t = String(v ?? '').trim()
  if (!t || /^(-+|–|tidak|tdk)$/i.test(t)) return 0
  const n = parseAngka(t)
  return Number.isNaN(n) ? 1 : n
}

/** Angka tampil: maksimal 2 desimal, koma desimal. */
export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ','))

type Baris = Record<string, string> | undefined
/** Isian tabel lain (kode → isian) untuk hitungan antartabel. */
export type IsiLain = Record<string, Partial<IsiGrid> | undefined>

/** Kunci baris penutup pada `cells` (isian manual lama / hasil hitungan untuk pembaca lain). */
export const FOOT_KEY = '__footer__'

const normNama = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
const kosong = (v: unknown) => !String(v ?? '').trim()
const jumlahkan = (a: number[]) => a.reduce((x, y) => x + y, 0)

/** Hasil hitungan satu sel kolom otomatis; NaN bila bahan hitungannya belum lengkap atau pembaginya 0. */
export function hitungAngka(spec: LkptGridSpec, baris: Baris, key: string, lain: IsiLain = {}): number {
  const h = spec.columns.find(c => c.key === key)?.hitung
  if (!h) return NaN
  const nilai = (k: string) => angkaSel(spec, baris, k, lain)
  if (h.jenis === 'jumlah') {
    const a = h.dari.map(nilai).filter(n => !Number.isNaN(n))
    return a.length ? jumlahkan(a) : NaN
  }
  if (h.jenis === 'turun') return penurunan(h.dari.map(nilai))
  if (h.jenis === 'ambil') {
    const nama = normNama(baris?.[h.cocok])
    const sama = nama ? (lain[h.tabel]?.rows || []).filter(r => normNama(r?.[h.cocok]) === nama) : []
    return sama.length === 1 ? parseAngka(sama[0][h.kolom]) : NaN
  }
  const b = nilai(h.bawah)
  return b ? (nilai(h.atas) / b) * (h.jenis === 'persen' ? 100 : 1) : NaN
}

/** Rata-rata persentase penurunan tahunan (minus = naik); NaN bila ada tahun kosong atau pembagi 0. */
export function penurunan(v: number[]): number {
  let n = 0
  for (let i = 1; i < v.length; i++) n += (v[i] - v[i - 1]) / v[i - 1]
  return Number.isFinite(n) ? (-n / (v.length - 1)) * 100 || 0 : NaN
}

/** Angka satu sel: hasil hitungan bila tersedia, selain itu isian yang tersimpan. */
export function angkaSel(spec: LkptGridSpec, baris: Baris, key: string, lain: IsiLain = {}): number {
  const h = hitungAngka(spec, baris, key, lain)
  if (!Number.isNaN(h)) return h
  const c = spec.columns.find(x => x.key === key)
  return parseAngka(baris?.[key], !(c?.persen || c?.hitung?.jenis === 'persen' || c?.hitung?.jenis === 'turun'))
}

/** Arti tanda pada persentase penurunan: tanpa tanda = turun, minus = naik, 0 = tetap. */
export function arahTren(teks: string): '' | 'Turun' | 'Naik' | 'Tetap' {
  const n = parseAngka(teks, false)
  return Number.isNaN(n) ? '' : n > 0 ? 'Turun' : n < 0 ? 'Naik' : 'Tetap'
}

/** Teks hasil hitungan satu sel, mis. "12", "24%", "1 : 25"; '' bila belum bisa dihitung. */
export function hitungSel(spec: LkptGridSpec, baris: Baris, key: string, lain: IsiLain = {}): string {
  const n = hitungAngka(spec, baris, key, lain)
  if (Number.isNaN(n)) return ''
  const j = spec.columns.find(c => c.key === key)?.hitung?.jenis
  return j === 'persen' || j === 'turun' ? `${fmt(n)}%` : j === 'rasio' ? `1 : ${fmt(n)}` : fmt(n)
}

const daftarBaris = (spec: LkptGridSpec, isi: Pick<IsiGrid, 'cells' | 'rows'>): Baris[] =>
  spec.mode === 'fixed' ? (spec.rows || []).map(r => isi.cells[r.key]) : isi.rows

/** Jumlah satu kolom pada seluruh baris; NaN bila belum ada angka. */
export function totalKolom(spec: LkptGridSpec, isi: Pick<IsiGrid, 'cells' | 'rows'>, key: string, lain: IsiLain = {}): number {
  const a = daftarBaris(spec, isi).map(b => angkaSel(spec, b, key, lain)).filter(n => !Number.isNaN(n))
  return a.length ? jumlahkan(a) : NaN
}

/** Nilai otomatis baris penutup untuk kolom `ck` ('' bila belum ada isian). */
export function hitungPenutup(spec: LkptGridSpec, isi: Pick<IsiGrid, 'cells' | 'rows'>, ck: string, lain: IsiLain = {}): string {
  const calc = spec.footer?.calc?.[ck]
  if (!calc) return ''
  const baris = daftarBaris(spec, isi)
  if (calc === 'centang') {
    const src = baris.map(b => b?.[ck]).filter(v => !kosong(v))
    return src.length ? fmt(jumlahkan(src.map(nilaiCentang))) : ''
  }
  if (typeof calc === 'object') {
    const [atas, bawah] = calc.rasio.map(k => totalKolom(spec, isi, k, lain))
    return bawah && !Number.isNaN(atas / bawah) ? `${fmt((atas / bawah) * 100)}%` : ''
  }
  if (calc === 'sum') {
    const n = totalKolom(spec, isi, ck, lain)
    return Number.isNaN(n) ? '' : fmt(n)
  }
  const nums = baris.map(b => angkaSel(spec, b, ck, lain)).filter(n => !Number.isNaN(n))
  if (!nums.length) return ''
  return fmt(jumlahkan(nums) / nums.length) + (spec.columns.find(c => c.key === ck)?.hitung?.jenis === 'persen' ? '%' : '')
}

/** Isian manual lama pada kolom/baris yang kini dihitung otomatis dan hasilnya berbeda. */
export interface BedaManual {
  lokasi: string
  lama: string
  hasil: string
}
/** Sama bila selisihnya sebatas pembulatan pada isian manual ("33.3" = 33,33). */
const samaAngka = (lama: string, hasil: string) => {
  const desimal = lama.match(/[.,](\d+)\D*$/)?.[1].length || 0
  return Math.abs(parseAngka(lama, false) - parseAngka(hasil, false)) <= Math.max(0.01, 0.5 * 10 ** -desimal * (desimal ? 1.02 : 0)) || parseAngka(lama) === parseAngka(hasil)
}

/**
 * Pisahkan isian manual lama pada sel otomatis: `beda` = nilainya tidak sama dengan hasil hitungan;
 * `bersih` = isian tanpa nilai manual yang sudah ada hitungannya (nilai yang rinciannya kosong dipertahankan).
 */
export function periksaManual(spec: LkptGridSpec, isi: IsiGrid, lain: IsiLain = {}): { beda: BedaManual[]; bersih: IsiGrid } {
  const beda: BedaManual[] = []
  const oto = spec.columns.filter(c => c.hitung)
  const bersihkan = (b: Record<string, string>, nama: string) => {
    const o = { ...b }
    for (const c of oto) {
      if (kosong(b[c.key])) continue
      const hasil = hitungSel(spec, b, c.key, lain)
      if (!hasil) continue
      if (!samaAngka(b[c.key], hasil)) beda.push({ lokasi: `${nama}, ${c.label}`, lama: b[c.key], hasil })
      delete o[c.key]
    }
    return o
  }
  const cells = { ...isi.cells }
  if (spec.mode === 'fixed') for (const r of spec.rows || []) if (cells[r.key]) cells[r.key] = bersihkan(cells[r.key], r.label || cells[r.key][LABEL_KEY] || r.key)
  const rows = spec.mode === 'dynamic' ? isi.rows.map((r, i) => bersihkan(r || {}, `Baris ${i + 1}`)) : isi.rows
  const kaki = { ...(cells[FOOT_KEY] || {}) }
  for (const [k, lama] of Object.entries(kaki)) {
    const hasil = kosong(lama) ? '' : hitungPenutup(spec, isi, k, lain)
    if (!hasil) continue
    if (!samaAngka(lama, hasil)) beda.push({ lokasi: spec.footer?.cells?.[k]?.replace(/[:=]\s*$/, '').trim() || 'Baris jumlah', lama, hasil })
    delete kaki[k]
  }
  if (cells[FOOT_KEY]) cells[FOOT_KEY] = kaki
  return { beda, bersih: { cells, rows, bidang: isi.bidang } }
}

/** Isian lengkap dengan seluruh hasil hitungan sebagai teks (untuk pembaca di luar grid, mis. AI). */
export function isiDenganHitungan(spec: LkptGridSpec, isi: IsiGrid, lain: IsiLain = {}): IsiGrid {
  const isikan = (b: Record<string, string>) => {
    const o = { ...b }
    for (const c of spec.columns) {
      if (!c.hitung) continue
      const v = hitungSel(spec, b, c.key, lain)
      o[c.key] = v && c.hitung.jenis === 'turun' ? `${v} (${arahTren(v).toLowerCase()})` : v || b[c.key] || ''
    }
    return o
  }
  const cells = Object.fromEntries(Object.entries(isi.cells).map(([k, b]) => [k, k === FOOT_KEY ? b : isikan(b || {})]))
  const kaki: Record<string, string> = { ...(cells[FOOT_KEY] || {}) }
  for (const k of Object.keys(spec.footer?.calc || {})) kaki[k] = hitungPenutup(spec, isi, k, lain) || kaki[k] || ''
  if (Object.values(kaki).some(v => v)) cells[FOOT_KEY] = kaki
  return { cells, rows: isi.rows.map(r => isikan(r || {})), bidang: isi.bidang }
}

/** Isian yang membuat hitungan salah atau tidak jalan — ditampilkan sebagai peringatan di bawah tabel. */
export function periksaIsian(spec: LkptGridSpec, isi: IsiGrid, lain: IsiLain = {}): string[] {
  const out: string[] = []
  const no = nomorKolom(spec)?.cols || []
  const kol = (k: string) => {
    const i = spec.columns.findIndex(c => c.key === k)
    return `${no[i] ? `kolom ${no[i]} ` : ''}${spec.columns[i].label}`
  }
  daftarBaris(spec, isi).forEach((b, i) => {
    if (!b) return
    const rd = spec.mode === 'fixed' ? spec.rows?.[i] : undefined
    const nama = rd?.label || b[LABEL_KEY] || `Baris ${i + 1}`
    for (const c of spec.columns)
      if (c.num && !rd?.disable?.includes(c.key) && !kosong(b[c.key]) && !/^[-–]+$/.test(b[c.key].trim()) && Number.isNaN(parseAngka(b[c.key])))
        out.push(`${nama}: ${kol(c.key)} berisi "${b[c.key]}", bukan angka, sehingga tidak ikut dihitung.`)
    for (const c of spec.columns) {
      const h = c.hitung
      if (h?.jenis === 'persen' || h?.jenis === 'rasio') {
        const [a, bw] = [angkaSel(spec, b, h.atas, lain), angkaSel(spec, b, h.bawah, lain)]
        if (Number.isNaN(a) !== Number.isNaN(bw)) out.push(`${nama}: ${c.label.split(/ = | \(\d/)[0]} belum dihitung karena ${kol(Number.isNaN(a) ? h.atas : h.bawah)} masih kosong.`)
        else if (h.jenis === 'persen' && a > bw) out.push(`${nama}: ${kol(h.atas)} lebih besar daripada ${kol(h.bawah)}, sehingga persentasenya di atas 100%.`)
      } else if (h?.jenis === 'turun') {
        const v = h.dari.map(k => angkaSel(spec, b, k, lain))
        if (v.some(n => !Number.isNaN(n)) && v.some(n => Number.isNaN(n))) out.push(`${nama}: ${c.label} belum dihitung karena ada tahun yang kosong. Isi 0 bila memang tidak ada.`)
        else if (v.slice(0, -1).some(n => n === 0)) out.push(`${nama}: ${c.label} tidak dapat dihitung karena ada tahun bernilai 0 sebagai pembagi.`)
      }
    }
    const s = (spec.seratus || []).map(k => angkaSel(spec, b, k, lain)).filter(n => !Number.isNaN(n))
    if (s.length && Math.abs(jumlahkan(s) - 100) > 0.5) out.push(`${nama}: jumlah persentase penilaian ${fmt(jumlahkan(s))}%, seharusnya 100%.`)
  })
  return out
}

/** Baris nomor kolom "(1) (2) …" seperti tabel panduan; null bila tabel resmi tidak bernomor. */
export function nomorKolom(spec: LkptGridSpec): { no: string; label: string; cols: string[] } | null {
  if (spec.tanpaNomor) return null
  let n = 0
  const no = spec.noKolom === false ? '' : `(${++n})`
  const label = spec.mode === 'fixed' ? `(${++n})` : ''
  return { no, label, cols: spec.columns.map((c: LkptCol) => c.no ?? `(${++n})`) }
}

export const adaIsiGrid = (g?: Partial<IsiGrid>): boolean =>
  (g?.rows || []).some(r => Object.values(r || {}).some(v => String(v ?? '').trim())) ||
  Object.values(g?.cells || {}).some(r => Object.values(r || {}).some(v => String(v ?? '').trim()))

const ambil = (r: Record<string, string>, peta: Record<string, string>) => {
  const o: Record<string, string> = {}
  for (const [lama, baru] of Object.entries(peta)) if (String(r?.[lama] ?? '').trim()) o[baru] = r[lama]
  return o
}

/** Kolom format lama yang maknanya sama persis pada format baru. Tabel lain mulai kosong. */
const PINDAH_ROWS: Record<string, Record<string, string>> = {
  L05: { nama: 'nama', aktif: 'penuhi' },
  L18: { bentuk: 'bentuk', target: 'target', bukti: 'bukti' },
}
/** Baris format lama → baris format baru (kolom tetap). */
const PINDAH_CELLS: Record<string, Record<string, string>> = {
  L19: {
    na1: 'na1', na2: 'na2', na3: 'na3', na4: 'na4', nb1: 'nb1', nb2: 'nb2', nb3: 'nb3',
    // Dulu NC1 = nasional & NC2 = internasional; panduan 2026: NC1 wilayah, NC2 nasional, NC3 internasional.
    nc1: 'nc_nas', nc2: 'nc_intl',
  },
}

export interface IsiTersimpan extends Partial<IsiGrid> {
  versi?: string
  arsip?: IsiGrid
}

/**
 * Isian siap tampil untuk spesifikasi saat ini. Bila tersimpan dalam format lama, kolom yang
 * maknanya sama dipindahkan dan isian lama UTUH disimpan di `arsip` (tidak ada data yang dibuang).
 */
export function muatIsian(id: string, spec: LkptGridSpec | undefined, s: IsiTersimpan): IsiGrid & { versi?: string; arsip?: IsiGrid } {
  const isi: IsiGrid = { cells: s.cells || {}, rows: s.rows || [], bidang: s.bidang || '' }
  if (!spec?.versi) return { ...isi, versi: s.versi, arsip: s.arsip }
  if (s.versi === spec.versi || !(adaIsiGrid(isi) || isi.bidang)) return { ...isi, versi: spec.versi, arsip: s.arsip }
  const pr = PINDAH_ROWS[id]
  const pc = PINDAH_CELLS[id]
  const cells: IsiGrid['cells'] = {}
  if (pc) for (const [lama, baru] of Object.entries(pc)) if (isi.cells[lama]) cells[baru] = { ...isi.cells[lama] }
  return {
    cells,
    rows: pr ? isi.rows.map(r => ambil(r, pr)).filter(r => Object.keys(r).length) : [],
    bidang: isi.bidang,
    versi: spec.versi,
    arsip: isi,
  }
}

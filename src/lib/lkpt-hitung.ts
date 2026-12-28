/**
 * Logika murni tabel LKPT (tanpa React): hitungan baris penutup, penomoran kolom,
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

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ','))

/** Nilai otomatis baris penutup untuk kolom `ck` ('' bila belum ada isian). */
export function hitungPenutup(spec: LkptGridSpec, isi: Pick<IsiGrid, 'cells' | 'rows'>, ck: string): string {
  const calc = spec.footer?.calc?.[ck]
  if (!calc) return ''
  const kolom = (k: string) => (spec.mode === 'fixed' ? (spec.rows || []).map(r => isi.cells[r.key]?.[k]) : isi.rows.map(r => r[k]))
  const angka = (k: string, ribuan = true) => kolom(k).map(v => parseAngka(v, ribuan)).filter(n => !Number.isNaN(n))
  const jumlah = (a: number[]) => a.reduce((x, y) => x + y, 0)
  if (calc === 'centang') {
    const src = kolom(ck).filter(v => String(v ?? '').trim())
    return src.length ? fmt(jumlah(src.map(nilaiCentang))) : ''
  }
  if (typeof calc === 'object') {
    const [atas, bawah] = calc.rasio.map(k => angka(k))
    const b = jumlah(bawah)
    return atas.length && b ? `${fmt((jumlah(atas) / b) * 100)}%` : ''
  }
  const nums = angka(ck, calc === 'sum')
  if (!nums.length) return ''
  return fmt(calc === 'avg' ? jumlah(nums) / nums.length : jumlah(nums))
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

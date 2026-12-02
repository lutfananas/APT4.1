/**
 * Mesin hitung tabel LKPT — dipakai grid (kolom/baris otomatis) dan panel
 * "Hasil hitung" (rumus Lampiran 3c). Murni fungsi, tanpa React.
 */
import type { LkptAuto, LkptCalc, LkptGridSpec } from './accreditation'

export type Cells = Record<string, Record<string, string>>
export type Rows = Record<string, string>[]

/** Ambil angka dari isian bebas ("12", "12,5", "NA = 7" → 7). NaN bila kosong. */
export function parseNum(v: unknown): number {
  const m = String(v ?? '').match(/-?\d+(?:[.,]\d+)?/g)
  if (!m) return NaN
  return parseFloat(m[m.length - 1].replace(',', '.'))
}

/** Format angka gaya Indonesia (koma desimal, maks 2 digit). */
export function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return ''
  const f = 10 ** digits
  const r = Math.round(n * f) / f
  return String(r).replace('.', ',')
}

const filled = (v: unknown) => String(v ?? '').trim() !== ''

/** Terapkan operasi otomatis pada sekumpulan nilai bernama. */
export function applyOp(op: LkptAuto, get: (k: string) => number): number {
  const vals = op.of.map(get)
  const [a, b] = vals
  switch (op.op) {
    case 'sum': {
      const ok = vals.filter(n => !Number.isNaN(n))
      return ok.length ? ok.reduce((x, y) => x + y, 0) : NaN
    }
    case 'div':
      return Number.isNaN(a) || Number.isNaN(b) || b === 0 ? NaN : a / b
    case 'pct':
      return Number.isNaN(a) || Number.isNaN(b) || b === 0 ? NaN : (a / b) * 100
    case 'drop':
      return Number.isNaN(a) || Number.isNaN(b) || a === 0 ? NaN : ((a - b) / a) * 100
    default:
      return NaN
  }
}

/** Satuan tampilan hasil operasi otomatis. */
export const opSuffix = (op: LkptAuto) => (op.op === 'pct' || op.op === 'drop' ? '%' : '')

/** Daftar baris (objek nilai mentah) untuk tabel apa pun. */
export function rowObjects(spec: LkptGridSpec, cells: Cells, rows: Rows): { key: string; vals: Record<string, string> }[] {
  if (spec.mode === 'fixed') return (spec.rows || []).map(r => ({ key: r.key, vals: cells[r.key] || {} }))
  return rows.map((r, i) => ({ key: String(i), vals: r }))
}

/** Nilai numerik satu sel (memperhitungkan kolom otomatis). */
export function cellNum(spec: LkptGridSpec, vals: Record<string, string>, colKey: string): number {
  const col = spec.columns.find(c => c.key === colKey)
  if (col?.auto) return applyOp(col.auto, k => cellNum(spec, vals, k))
  return parseNum(vals[colKey])
}

/** Jumlah satu kolom di seluruh baris (NaN bila tak ada angka). */
export function colSum(spec: LkptGridSpec, cells: Cells, rows: Rows, colKey: string): number {
  const nums = rowObjects(spec, cells, rows).map(r => cellNum(spec, r.vals, colKey)).filter(n => !Number.isNaN(n))
  return nums.length ? nums.reduce((a, b) => a + b, 0) : NaN
}

/** Nilai sel footer (sum/avg/count/operasi atas jumlah kolom). */
export function footerNum(spec: LkptGridSpec, cells: Cells, rows: Rows, colKey: string, calc: LkptCalc): number {
  const objs = rowObjects(spec, cells, rows)
  if (calc === 'count') {
    const n = objs.filter(r => filled(r.vals[colKey])).length
    return objs.length ? n : NaN
  }
  if (calc === 'sum' || calc === 'avg') {
    const nums = objs.map(r => cellNum(spec, r.vals, colKey)).filter(n => !Number.isNaN(n))
    if (!nums.length) return NaN
    const s = nums.reduce((a, b) => a + b, 0)
    return calc === 'avg' ? s / nums.length : s
  }
  return applyOp(calc, k => colSum(spec, cells, rows, k))
}

export const footerSuffix = (calc: LkptCalc) => (typeof calc === 'object' ? opSuffix(calc) : '')

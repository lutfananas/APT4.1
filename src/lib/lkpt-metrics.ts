/**
 * Hasil hitung indikator dari isian tabel LKPT — rumus & ambang Lampiran 3c
 * (PTS Akademik, status Terakreditasi Unggul). Dipakai tab LKPT (per tabel)
 * dan tab Indikator LED (per butir) agar tim melihat angka & status secara langsung.
 */
import { LKPT_GRID } from './accreditation'
import { type Cells, type Rows, cellNum, colSum, fmt, parseNum, rowObjects } from './lkpt-calc'

export interface TableData {
  cells?: Cells
  rows?: Rows
}
export type AllTables = Record<string, TableData | undefined>

export type MetricStatus = 'ok' | 'bad' | 'na' | 'info'
export interface Metric {
  /** Tabel sumber utama (id LKPT). */
  tabel: string
  /** Kode indikator LED yang memakai angka ini. */
  ind: string[]
  label: string
  rumus: string
  /** Substitusi angka, mis. "(12 + 3) / 120 × 100%". */
  hitung: string
  value: string
  ambang: string
  status: MetricStatus
  note?: string
}

const NA = (n: number) => Number.isNaN(n) || !Number.isFinite(n)
const show = (n: number, suf = '') => (NA(n) ? '—' : `${fmt(n)}${suf}`)
const z = (n: number) => (NA(n) ? 0 : n)

export function computeMetrics(all: AllTables): Metric[] {
  const t = (id: string) => {
    const spec = LKPT_GRID[id]
    const d = all[id] || {}
    return { spec, cells: (d.cells || {}) as Cells, rows: (d.rows || []) as Rows }
  }
  const sum = (id: string, col: string) => {
    const x = t(id)
    return x.spec ? colSum(x.spec, x.cells, x.rows, col) : NaN
  }
  const cell = (id: string, row: string, col: string) => {
    const x = t(id)
    return x.spec ? cellNum(x.spec, x.cells[row] || {}, col) : NaN
  }
  const objs = (id: string) => {
    const x = t(id)
    return x.spec ? rowObjects(x.spec, x.cells, x.rows) : []
  }
  const filledRows = (id: string, keys: string[]) => objs(id).filter(r => keys.some(k => String(r.vals[k] ?? '').trim() !== ''))

  // NDT: Tabel II-1.C.1 (L07) → fallback Tabel II-1.A.1 (L02)
  const ndt07 = sum('L07', 'jumlah')
  const NDT = !NA(ndt07) && ndt07 > 0 ? ndt07 : sum('L02', 'dt')
  const ndtSrc = !NA(ndt07) && ndt07 > 0 ? 'NDT Tabel II-1.C.1' : 'NDT Tabel II-1.A.1 (II-1.C.1 belum diisi)'
  const ndtOk = !NA(NDT) && NDT > 0
  const st = (ok: boolean | null): MetricStatus => (ok === null ? 'na' : ok ? 'ok' : 'bad')
  const M: Metric[] = []

  // ---- Indikator 4: Tabel 1
  {
    const nps = sum('L01', 'jumlah')
    const ua = z(cell('L01', 'unggul', 'jumlah')) + z(cell('L01', 'a', 'jumlah'))
    const pct = !NA(nps) && nps > 0 ? (ua / nps) * 100 : NaN
    const amb = !NA(nps) && (nps <= 10 || nps >= 40) ? 20 : 15
    M.push({ tabel: 'L01', ind: ['4'], label: '% PS Terakreditasi Unggul/A', rumus: '(NUnggul + NA) / NPS × 100%', hitung: `${ua} / ${show(nps)} × 100%`, value: show(pct, '%'),
      ambang: `≥ ${amb}% (NPS ${!NA(nps) && (nps <= 10 || nps >= 40) ? '≤10 atau ≥40' : '10–40'}) · syarat perlu`, status: st(NA(pct) ? null : pct >= amb),
      note: 'Pembagi belum dikurangi PS Terakreditasi Pertama/Sementara — kurangkan manual bila ada (persentase akan naik).' })
  }
  // ---- 6C: RMDT
  {
    const nm = sum('L02', 'mhs'), nd = sum('L02', 'dt')
    const x = !NA(nm) && !NA(nd) && nd > 0 ? nm / nd : NaN
    M.push({ tabel: 'L02', ind: ['6C'], label: 'RMDT (rasio mahasiswa/dosen tetap)', rumus: 'NM / NDT', hitung: `${show(nm)} / ${show(nd)}`, value: show(x), ambang: '15 < RMDT < 40', status: st(NA(x) ? null : x > 15 && x < 40) })
  }
  // ---- 7A: % Doktor + prodi < 5
  {
    const x = t('L03')
    const foot = x.cells['__footer__'] || {}
    const t4 = !NA(parseNum(foot.dok)) ? parseNum(foot.dok) : sum('L03', 'dok')
    const t6 = !NA(parseNum(foot.jumlah)) ? parseNum(foot.jumlah) : sum('L03', 'jumlah')
    const pct = !NA(t4) && !NA(t6) && t6 > 0 ? (t4 / t6) * 100 : NaN
    M.push({ tabel: 'L03', ind: ['7A'], label: '% dosen tetap Doktor', rumus: 'Total(4) / Total(6) × 100%', hitung: `${show(t4)} / ${show(t6)} × 100%`, value: show(pct, '%'), ambang: '≥ 20% · syarat perlu', status: st(NA(pct) ? null : pct >= 20) })
    const prodi = filledRows('L03', ['nama', 'kode'])
    const kurang = prodi.filter(r => {
      const n = cellNum(x.spec, r.vals, 'jumlah')
      return !NA(n) && n < 5
    })
    M.push({ tabel: 'L03', ind: ['7A'], label: 'Prodi dengan < 5 dosen tetap', rumus: 'hitung baris dengan kolom (6) < 5', hitung: `${kurang.length} dari ${prodi.length} prodi`, value: String(kurang.length), ambang: '0 prodi · syarat perlu',
      status: st(prodi.length ? kurang.length === 0 : null), note: kurang.length ? 'Prodi: ' + kurang.map(r => r.vals.nama || r.vals.kode).join(', ') : undefined })
  }
  // ---- 7B: PDTT
  {
    const ndtt = sum('L04', 'jumlah')
    const p = !NA(ndtt) && ndtOk ? (ndtt / (ndtt + NDT)) * 100 : NaN
    M.push({ tabel: 'L04', ind: ['7B'], label: 'PDTT', rumus: 'NDTT / (NDTT + NDT) × 100%', hitung: `${show(ndtt)} / (${show(ndtt)} + ${show(NDT)}) × 100%`, value: show(p, '%'), ambang: '< 40%', status: st(NA(p) ? null : p < 40), note: ndtSrc })
  }
  // ---- 7C: GB prodi doktor
  {
    const x = t('L06')
    const rs = filledRows('L06', ['prodi', 'nama'])
    const per = new Map<string, number>()
    for (const r of rs) {
      const v = cellNum(x.spec, r.vals, 'pct')
      if (!NA(v)) per.set(r.vals.prodi || r.vals.nama || '?', v)
    }
    const low = [...per.entries()].filter(([, v]) => v <= 50)
    M.push({ tabel: 'L06', ind: ['7C'], label: 'Prodi doktor dengan Guru Besar ≤ 50%', rumus: '(7)/(6) × 100% per prodi doktor', hitung: per.size ? [...per.entries()].map(([k, v]) => `${k}: ${fmt(v)}%`).join('; ') : 'belum ada data',
      value: per.size ? String(low.length) : '—', ambang: 'Seluruh prodi doktor > 50% GB', status: st(per.size ? low.length === 0 : null), note: per.size ? undefined : 'Bila UNITA tidak menyelenggarakan program doktor, nyatakan di narasi.' })
  }
  // ---- 10B: Tabel 23
  {
    const a = sum('L05', 'luar'), b = sum('L05', 'syarat')
    const p = !NA(a) && !NA(b) && b > 0 ? (a / b) * 100 : NaN
    M.push({ tabel: 'L05', ind: ['10B'], label: '% mahasiswa ≥ 10 sks di luar prodi', rumus: 'Σ(5) / Σ(4) × 100%', hitung: `${show(a)} / ${show(b)} × 100%`, value: show(p, '%'), ambang: '> 10%', status: st(NA(p) ? null : p > 10) })
  }
  // ---- 11: DTGBLK
  {
    const gb = sum('L07', 'gb'), lk = sum('L07', 'lk')
    const p = ndtOk ? ((z(gb) + z(lk)) / NDT) * 100 : NaN
    M.push({ tabel: 'L07', ind: ['11'], label: 'DTGBLK', rumus: '(NDTGB + NDTLK) / NDT × 100%', hitung: `(${show(gb)} + ${show(lk)}) / ${show(NDT)} × 100%`, value: show(p, '%'), ambang: '≥ 10% · syarat perlu', status: st(NA(p) ? null : p >= 10) })
  }
  // ---- 12A: RPL, PKMTK, PK2MTK
  {
    const x = t('L08')
    const isS1 = (j: string) => !j.trim() || /\bs-?1\b|sarjana/i.test(j)
    const drops = rowObjects(x.spec, x.cells, x.rows).filter(r => isS1(String(r.vals.jenjang || '')))
      .map(r => cellNum(x.spec, r.vals, 'pct')).filter(n => !NA(n))
    const rpl = drops.length ? drops.reduce((a, b) => a + b, 0) / drops.length : NaN
    M.push({ tabel: 'L08', ind: ['12A', '12B'], label: 'RPL (rerata penurunan lulusan Sarjana)', rumus: 'rerata[(TS-2 − TS)/TS-2 × 100%]', hitung: drops.length ? `rerata ${drops.length} prodi` : 'belum ada data', value: show(rpl, '%'), ambang: '< 20% (3 tahun: TS-2 s.d. TS)', status: st(NA(rpl) ? null : rpl < 20) })
    const d1 = cell('L09', 'ts3', 'a_ts3'), f1 = cell('L09', 'ts3', 'lulus')
    const pk = !NA(d1) && !NA(f1) && d1 > 0 ? (f1 / d1) * 100 : NaN
    M.push({ tabel: 'L09', ind: ['12A', '12B'], label: 'PKMTK Sarjana', rumus: 'f1 / d1 × 100%', hitung: `${show(f1)} / ${show(d1)} × 100%`, value: show(pk, '%'), ambang: '> 35%', status: st(NA(pk) ? null : pk > 35) })
    const d2 = cell('L10', 'ts2', 'a_ts2'), f2 = cell('L10', 'ts2', 'lulus')
    const pk3 = !NA(d2) && !NA(f2) && d2 > 0 ? (f2 / d2) * 100 : NaN
    M.push({ tabel: 'L10', ind: ['12A'], label: 'PKMTK Diploma Tiga', rumus: 'f2 / d2 × 100%', hitung: `${show(f2)} / ${show(d2)} × 100%`, value: show(pk3, '%'), ambang: '> 35% (bila ada D3)', status: st(NA(pk3) ? null : pk3 > 35) })
    const a1 = cell('L11', 'ts6', 'a_ts6'), c1 = cell('L11', 'ts6', 'lulus')
    const p2 = !NA(a1) && !NA(c1) && a1 > 0 ? (c1 / a1) * 100 : NaN
    M.push({ tabel: 'L11', ind: ['12A', '12B'], label: 'PK2MTK Sarjana', rumus: 'c1 / a1 × 100%', hitung: `${show(c1)} / ${show(a1)} × 100%`, value: show(p2, '%'), ambang: '> 60%', status: st(NA(p2) ? null : p2 > 60) })
    const a2 = cell('L12', 'ts4', 'a_ts4'), c2 = cell('L12', 'ts4', 'lulus')
    const p3 = !NA(a2) && !NA(c2) && a2 > 0 ? (c2 / a2) * 100 : NaN
    M.push({ tabel: 'L12', ind: ['12A'], label: 'PK2MTK Diploma Tiga', rumus: 'c2 / a2 × 100%', hitung: `${show(c2)} / ${show(a2)} × 100%`, value: show(p3, '%'), ambang: '> 60% (bila ada D3)', status: st(NA(p3) ? null : p3 > 60) })
  }
  // ---- 14A: daya saing lulusan
  {
    const rs = filledRows('L18', ['bentuk'])
    const tercapai = rs.filter(r => {
      const tg = parseNum(r.vals.target), cp = parseNum(r.vals.c_ts)
      return !NA(tg) && !NA(cp) && cp >= tg
    }).length
    M.push({ tabel: 'L18', ind: ['14A'], label: 'Aspek daya saing lulusan tercapai (capaian TS ≥ target)', rumus: 'hitung baris dengan Capaian TS ≥ Target', hitung: `${tercapai} dari ${rs.length} aspek terisi`, value: rs.length ? String(tercapai) : '—', ambang: 'Minimal 3 dari 4 aspek', status: st(rs.length ? tercapai >= 3 : null) })
  }
  // ---- 14B: kepuasan pengguna
  {
    const x = t('L14')
    const ro = rowObjects(x.spec, x.cells, x.rows)
    const puas = ro.map(r => z(parseNum(r.vals.sb)) + z(parseNum(r.vals.b))).filter((_, i) => !NA(parseNum(ro[i].vals.sb)) || !NA(parseNum(ro[i].vals.b)))
    const avg = puas.length ? puas.reduce((a, b) => a + b, 0) / puas.length : NaN
    const bad = ro.filter(r => {
      const s = ['sb', 'b', 'c', 'kb'].map(k => parseNum(r.vals[k]))
      return s.some(n => !NA(n)) && Math.abs(s.reduce((a, b) => a + z(b), 0) - 100) > 0.5
    }).map(r => (x.spec.rows || []).find(d => d.key === r.key)?.label)
    M.push({ tabel: 'L14', ind: ['14B'], label: 'Rerata kepuasan pengguna (SB + B)', rumus: 'rerata(%SB + %B) 7 aspek', hitung: puas.length ? `${puas.length} aspek terisi` : 'belum ada data', value: show(avg, '%'), ambang: 'Tidak ada ambang angka; responden ≥ 50% lulusan', status: NA(avg) ? 'na' : 'info',
      note: bad.length ? `Baris tidak berjumlah 100%: ${bad.join(', ')}` : undefined })
  }
  // ---- 15A: PPM, PMAP, PLLK
  {
    const a = sum('L15', 'ts2'), b = sum('L15', 'ts')
    const ppm = !NA(a) && !NA(b) && a > 0 ? ((a - b) / a) * 100 : NaN
    M.push({ tabel: 'L15', ind: ['15A', '15B'], label: 'PPM (penurunan mahasiswa baru)', rumus: '(Σ TS-2 − Σ TS) / Σ TS-2 × 100%', hitung: `(${show(a)} − ${show(b)}) / ${show(a)} × 100%`, value: show(ppm, '%'), ambang: '< 20% (3 tahun terakhir)', status: st(NA(ppm) ? null : ppm < 20) })
    const x16 = t('L16')
    const ro16 = rowObjects(x16.spec, x16.cells, x16.rows)
    const cnt = (k: string) => ro16.filter(r => String(r.vals[k] ?? '').trim() !== '').length
    const na1 = cnt('prov'), nb1 = cnt('nas'), nc1 = cnt('intl')
    const mhs = sum('L02', 'mhs')
    const pmap = !NA(mhs) && mhs > 0 ? ((na1 + nb1 + nc1) / mhs) * 100 : NaN
    M.push({ tabel: 'L16', ind: ['15A', '15B'], label: 'PMAP (prestasi mahasiswa)', rumus: '(NA1 + NB1 + NC1) / mahasiswa aktif TS × 100%', hitung: `(${na1} + ${nb1} + ${nc1}) / ${show(mhs)} × 100%`, value: NA(pmap) ? '—' : `${fmt(pmap, 3)}%`, ambang: '> 0,01%', status: st(NA(pmap) ? null : pmap > 0.01),
      note: 'Untuk PMAP hanya prestasi peringkat 1–3 pada tahun TS; pastikan baris tahun lain tidak ikut terhitung. Mahasiswa aktif dari Tabel II-1.A.1.' })
    const lul = cell('L27', 'sarjana', 'lulusan'), tot = cell('L27', 'sarjana', 'total'), resp = cell('L27', 'sarjana', 'resp')
    const pllk = !NA(lul) && !NA(tot) && lul > 0 ? (tot / lul) * 100 : NaN
    const pr = !NA(lul) && !NA(resp) && lul > 0 ? (resp / lul) * 100 : NaN
    M.push({ tabel: 'L27', ind: ['15A', '15B'], label: 'PLLK Sarjana (terserap ≤ 1 tahun)', rumus: '(A + B + C) / lulusan TS-3 s.d. TS-1 × 100%', hitung: `${show(tot)} / ${show(lul)} × 100%`, value: show(pllk, '%'), ambang: '> 20%', status: st(NA(pllk) ? null : pllk > 20) })
    M.push({ tabel: 'L27', ind: ['15A', '14B'], label: 'Persentase responden tracer study', rumus: '(4) / (3) × 100%', hitung: `${show(resp)} / ${show(lul)} × 100%`, value: show(pr, '%'), ambang: '≥ 50% lulusan', status: st(NA(pr) ? null : pr >= 50) })
  }
  // ---- 18A / 22A: produktivitas
  for (const [id, ind, lab] of [['L28', '18A', 'penelitian'], ['L30', '22A', 'PkM']] as const) {
    const j = sum(id, 'jumlah')
    const r = !NA(j) && ndtOk ? j / NDT : NaN
    M.push({ tabel: id, ind: [ind], label: `Judul ${lab} per dosen tetap (3 tahun)`, rumus: `Σ judul ${lab} / NDT`, hitung: `${show(j)} / ${show(NDT)}`, value: show(r), ambang: 'Tidak ada ambang angka; bandingkan dengan target Renstra', status: NA(r) ? 'na' : 'info', note: ndtSrc })
  }
  // ---- 18C: RLP
  {
    const g = (k: string) => z(cell('L19', k, 'jumlah'))
    const num3c = ['na2', 'na3', 'na4', 'nb2', 'nb3', 'nc2n', 'nc3i', 'nd'].map(g)
    const s3c = num3c.reduce((a, b) => a + b, 0)
    const rlp = ndtOk ? (s3c / NDT) * 100 : NaN
    M.push({ tabel: 'L19', ind: ['18C', '18B'], label: 'RLP (Lampiran 3c)', rumus: '(NA2 + NA3 + NA4 + NB2 + NB3 + NC2 + NC3 + ND) / NDT × 100%', hitung: `(${num3c.join(' + ')}) / ${show(NDT)} × 100%`, value: show(rlp, '%'), ambang: '≥ 100%', status: st(NA(rlp) ? null : rlp >= 100),
      note: 'NA2 hanya Sinta 1–2. ' + ndtSrc })
    const all4a = ['na1', 'na2', 'na3', 'na4', 'nb1', 'nb2', 'nb3', 'nc1w', 'nc2n', 'nc3i'].map(g).reduce((a, b) => a + b, 0)
    const r4a = ndtOk ? (all4a / NDT) * 100 : NaN
    M.push({ tabel: 'L19', ind: ['18C'], label: 'RLP versi Lampiran 4a (pembanding)', rumus: '(NA1+…+NC3) / NDT × 100%', hitung: `${all4a} / ${show(NDT)} × 100%`, value: show(r4a, '%'), ambang: 'Pembanding saja', status: NA(r4a) ? 'na' : 'info' })
  }
  // ---- 19: sitasi
  {
    const s = sum('L29', 'sitasi')
    M.push({ tabel: 'L29', ind: ['19'], label: 'Total artikel yang mensitasi', rumus: 'Σ kolom (4)', hitung: `${filledRows('L29', ['judul']).length} artikel disitasi`, value: show(s), ambang: 'Sesuai target berdampak Renstra', status: NA(s) ? 'na' : 'info' })
  }
  // ---- 23B: RRD + RHKI
  {
    const names = new Set(filledRows('L20', ['nama']).map(r => String(r.vals.nama).trim().toLowerCase()))
    const nrd = names.size
    const rrd = ndtOk ? (nrd / NDT) * 100 : NaN
    const g = (k: string) => z(cell('L22', k, 'jumlah'))
    const na = g('paten') + g('paten_s')
    const nb = ['merek', 'ig', 'di', 'dtls', 'rd', 'pvt', 'hc'].map(g).reduce((a, b) => a + b, 0)
    const nc = ['ttg', 'produk', 'seni', 'rekayasa'].map(g).reduce((a, b) => a + b, 0)
    const rhki = ndtOk ? ((na + nb + nc) / NDT) * 100 : NaN
    M.push({ tabel: 'L20', ind: ['23A', '23B'], label: 'RRD (rekognisi dosen)', rumus: 'NRD / NDT × 100%', hitung: `${nrd} dosen / ${show(NDT)} × 100%`, value: show(rrd, '%'), ambang: 'Dijumlah dengan RHKI', status: NA(rrd) ? 'na' : 'info', note: 'NRD = nama dosen unik pada Tabel 21. ' + ndtSrc })
    M.push({ tabel: 'L22', ind: ['23B', '22B'], label: 'RHKI (luaran PkM ber-HKI/produk)', rumus: '(NA + NB + NC) / NDT × 100%', hitung: `(${na} + ${nb} + ${nc}) / ${show(NDT)} × 100%`, value: show(rhki, '%'), ambang: 'Dijumlah dengan RRD', status: NA(rhki) ? 'na' : 'info' })
    const tot = NA(rrd) || NA(rhki) ? NaN : rrd + rhki
    for (const id of ['L20', 'L22']) {
      M.push({ tabel: id, ind: id === 'L20' ? [] : ['23B'], label: 'RRD + RHKI', rumus: 'RRD + RHKI', hitung: `${show(rrd, '%')} + ${show(rhki, '%')}`, value: show(tot, '%'), ambang: '≥ 100%', status: st(NA(tot) ? null : tot >= 100) })
    }
  }
  // ---- 34 (+25): kepuasan stakeholder
  {
    const x = t('L23')
    const vals = rowObjects(x.spec, x.cells, x.rows).map(r => cellNum(x.spec, r.vals, 'puas')).filter(n => !NA(n))
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : NaN
    const low = rowObjects(x.spec, x.cells, x.rows).filter(r => { const v = cellNum(x.spec, r.vals, 'puas'); return !NA(v) && v < 80 }).map(r => (x.spec.rows || []).find(d => d.key === r.key)?.label)
    M.push({ tabel: 'L23', ind: ['34', '25'], label: 'Rerata stakeholder puas (SB + B)', rumus: 'rerata(%SB + %B) per stakeholder', hitung: `${vals.length} stakeholder terisi`, value: show(avg, '%'), ambang: '≥ 80%', status: st(NA(avg) ? null : avg >= 80), note: low.length ? `Di bawah 80%: ${low.join(', ')}` : undefined })
  }
  // ---- 35: audit
  {
    const rs = filledRows('L24', ['lembaga', 'opini'])
    const last = rs[rs.length - 1]
    const wtp = last ? /wajar\s+tanpa|\bwtp\b|unqualified/i.test(String(last.vals.opini || '')) : null
    M.push({ tabel: 'L24', ind: ['35'], label: 'Opini audit KAP tahun terakhir', rumus: 'Opini = Wajar Tanpa Pengecualian', hitung: last ? `${last.vals.lembaga || '?'} (${last.vals.tahun || '?'})` : 'belum ada data', value: last ? String(last.vals.opini || '—') : '—', ambang: 'WTP + ikhtisar dipublikasikan · syarat perlu', status: st(wtp) })
  }
  return M
}

export const metricsForTable = (id: string, all: AllTables) => computeMetrics(all).filter(m => m.tabel === id)
export const metricsForInd = (kode: string, all: AllTables) => computeMetrics(all).filter(m => m.ind.includes(kode))

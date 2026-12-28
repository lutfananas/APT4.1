/**
 * Indikator turunan tabel LKPT (RMDT, PDTT, DTGBLK, RPL, PKMTK, PPM, PLLK, RLP, RRD, RHKI, …):
 * dihitung dari isian tabel, termasuk antartabel (NDT dari II-1.C.1).
 * Rumus diambil dari aspek penilaian butir LED (Lampiran 3c PerBAN-PT 19/2026), kecuali `sumber` menyebut lain.
 */
import raw from '../data/accreditation.json'
import type { LkptGridSpec } from './accreditation'
import { angkaSel, fmt, hitungPenutup, parseAngka, muatIsian, penurunan, totalKolom, type IsiGrid, type IsiLain, type IsiTersimpan } from './lkpt-hitung'

const GRID = raw.LKPT_GRID as unknown as Record<string, LkptGridSpec>

export interface Indikator {
  kode: string
  nama: string
  rumus: string
  sumber: string
  /** Hasil siap tampil; '' bila bahan hitungannya belum lengkap. */
  nilai: string
  ambang?: string
  /** Hasil terhadap ambang Unggul; undefined bila belum terhitung atau tanpa ambang. */
  ok?: boolean
  ket?: string
  /** Nilai adalah persentase penurunan; tampilkan arah Turun/Naik di sampingnya. */
  tren?: boolean
}

/** Isian semua tabel dalam format panduan 2026 (isian format lama dipindahkan seperti saat tampil). */
export const semuaIsian = (lkpt: Record<string, IsiTersimpan | undefined>): IsiLain =>
  Object.fromEntries(Object.keys(GRID).filter(k => lkpt[k]).map(k => [k, muatIsian(k, GRID[k], lkpt[k]!)]))

const L3C = (butir: string) => `Butir LED ${butir}`
const PP = 'Lampiran PerBAN-PT 18/2024, Tabel 1 no. 1 dan 5'

export function hitungIndikator(id: string, semua: IsiLain): Indikator[] {
  const isi = (k: string): IsiGrid => ({ cells: semua[k]?.cells || {}, rows: semua[k]?.rows || [], bidang: '' })
  const tot = (k: string, kolom: string) => totalKolom(GRID[k], isi(k), kolom, semua)
  const sel = (k: string, baris: string, kolom: string) => angkaSel(GRID[k], isi(k).cells[baris], kolom, semua)
  const jml = (k: string, baris: string[], kolom: string) => {
    const a = baris.map(b => sel(k, b, kolom)).filter(n => !Number.isNaN(n))
    return a.length ? a.reduce((x, y) => x + y, 0) : NaN
  }
  const per = (a: number, b: number) => (b ? (a / b) * 100 : NaN)
  const buat = (x: Omit<Indikator, 'nilai' | 'ok'>, n: number, uji?: (n: number) => boolean, tampil = (v: number) => `${fmt(v)}%`): Indikator =>
    Number.isNaN(n) ? { ...x, nilai: '' } : { ...x, nilai: tampil(n), ok: uji?.(n) }

  /** Semua baris yang mulai diisi sudah lengkap pada kolom-kolom ini; bila belum, indikator tidak ditampilkan. */
  const lengkap = (kolom: string[]) =>
    (GRID[id].mode === 'fixed' ? (GRID[id].rows || []).map(x => isi(id).cells[x.key]) : isi(id).rows).every(b => {
      const n = kolom.filter(k => Number.isNaN(angkaSel(GRID[id], b, k, semua))).length
      return n === 0 || n === kolom.length
    })
  /** `buat` yang menahan hasil selama ada baris belum lengkap. */
  const buatLengkap = (kolom: string[], x: Omit<Indikator, 'nilai' | 'ok'>, n: number, uji?: (n: number) => boolean, tampil?: (v: number) => string) =>
    lengkap(kolom) ? buat(x, n, uji, tampil) : buat({ ...x, ket: `Belum dihitung karena ada baris yang datanya belum lengkap. ${x.ket || ''}`.trim() }, NaN)

  // NDT resmi = total kolom (10) II-1.C.1; cadangan: Total(6) II-1.A.4 bila II-1.C.1 belum diisi.
  const n7 = tot('L07', 'jumlah')
  const n3 = tot('L03', 'jumlah')
  const ndt = Number.isNaN(n7) ? n3 : n7
  const ketNdt = Number.isNaN(ndt)
    ? 'NDT belum ada: isi dulu Tabel II-1.C.1 (L07).'
    : Number.isNaN(n7)
      ? `NDT = ${fmt(ndt)} dari Tabel II-1.A.4 (L03) karena Tabel II-1.C.1 (L07) belum terisi.`
      : `NDT = ${fmt(ndt)} dari Tabel II-1.C.1 (L07).${!Number.isNaN(n3) && n3 !== n7 ? ` Periksa: Total(6) Tabel II-1.A.4 (L03) = ${fmt(n3)}, seharusnya sama.` : ''}`

  const rrd = (() => {
    const nama = new Set(isi('L20').rows.map(r => String(r?.nama ?? '').replace(/\s+/g, ' ').trim().toLowerCase()).filter(Boolean))
    return nama.size ? per(nama.size, ndt) : NaN
  })()
  const rhki = per(tot('L21', 'jumlah'), ndt)
  const RRD = () =>
    buat({ kode: 'RRD', nama: 'Rekognisi dosen tetap', rumus: 'NRD / NDT × 100', sumber: L3C('23B'), ket: `NRD = banyaknya nama dosen berbeda di Tabel 21. Tulis nama dosen yang sama dengan ejaan yang sama. ${ketNdt}` }, rrd)
  const RHKI = () =>
    buat({ kode: 'RHKI', nama: 'Luaran HKI, produk, dan jasa', rumus: '(NA + NB + NC) / NDT × 100', sumber: L3C('23B'), ket: `NA = paten dan paten sederhana, NB = HKI lainnya, NC = teknologi tepat guna, produk, karya seni, rekayasa sosial (baris jenis lainnya). ${ketNdt}` }, rhki)
  const GAB = () => buat({ kode: 'RRD + RHKI', nama: 'Gabungan rekognisi dan luaran', rumus: 'RRD + RHKI (Tabel 21 dan Tabel 22)', sumber: L3C('23B'), ambang: '≥ 100%' }, rrd + rhki, n => n >= 100)

  switch (id) {
    case 'L01': {
      const nps = tot(id, 'jumlah')
      const batas = nps > 10 && nps < 40 ? 15 : 20
      return [buat({ kode: 'Prodi Unggul/A', nama: 'Persentase prodi terakreditasi Unggul dan/atau A', rumus: '(NUnggul + NA) / NPS × 100', sumber: L3C('4'), ambang: Number.isNaN(nps) ? '≥ 20% (≤ 10 atau ≥ 40 prodi), ≥ 15% (10–40 prodi)' : `≥ ${batas}% untuk ${fmt(nps)} prodi`, ket: 'Prodi berstatus Terakreditasi Pertama atau Sementara tidak menjadi pembagi, jadi jangan dimasukkan ke tabel ini.' }, per(jml(id, ['unggul', 'a'], 'jumlah') || 0, nps), n => n >= batas)]
    }
    case 'L02':
      return [buatLengkap(['dt', 'mhs'], { kode: 'RMDT', nama: 'Rasio mahasiswa per dosen tetap', rumus: 'NM / NDT = jumlah kolom (5) / jumlah kolom (4)', sumber: L3C('6C'), ambang: 'antara 15 dan 40', ket: 'Dihitung dari semua prodi di tabel ini; isi hanya program utama di luar PJJ.' }, per(tot(id, 'mhs'), tot(id, 'dt')) / 100, n => n > 15 && n < 40, fmt)]
    case 'L03': {
      const ada = isi(id).rows.map(r => angkaSel(GRID[id], r, 'jumlah', semua)).filter(n => !Number.isNaN(n))
      return [
        buat({ kode: 'Dosen Doktor', nama: 'Persentase dosen tetap berpendidikan Doktor', rumus: 'Total(4) / Total(6) × 100', sumber: L3C('7A'), ambang: '≥ 20%' }, per(tot(id, 'dok'), n3), n => n >= 20),
        buat({ kode: 'Prodi ≥ 5 dosen', nama: 'Prodi yang memiliki minimal 5 dosen tetap', rumus: 'Banyaknya baris dengan kolom (6) ≥ 5', sumber: L3C('7A'), ambang: 'semua prodi' }, ada.length ? ada.filter(n => n >= 5).length : NaN, n => n === ada.length, n => `${n} dari ${ada.length} prodi`),
      ]
    }
    case 'L04': {
      const t = tot(id, 'jumlah')
      return [buat({ kode: 'PDTT', nama: 'Persentase dosen tidak tetap', rumus: 'NDTT / (NDTT + NDT) × 100', sumber: L3C('7B'), ambang: '< 40%', ket: `NDTT = jumlah kolom (7). ${ketNdt}` }, per(t, t + ndt), n => n < 40)]
    }
    case 'L05':
      return [buat({ kode: 'Beban belajar luar prodi', nama: 'Rata-rata persentase mahasiswa yang memenuhi', rumus: 'Rata-rata kolom (6)', sumber: L3C('10B'), ambang: '> 10%' }, parseAngka(hitungPenutup(GRID[id], isi(id), 'pct', semua), false), n => n > 10)]
    case 'L07':
      return [buat({ kode: 'DTGBLK', nama: 'Persentase Guru Besar dan Lektor Kepala', rumus: '(NDTGB + NDTLK) / NDT × 100', sumber: L3C('11'), ambang: '≥ 10%', ket: 'NDTGB = total kolom (5), NDTLK = total kolom (6), NDT = total kolom (10).' }, per((tot(id, 'gb') || 0) + (tot(id, 'lk') || 0), n7), n => n >= 10)]
    case 'L08':
      return [buatLengkap(['ts2', 'ts1', 'ts'], { kode: 'RPL', nama: 'Rerata persentase penurunan lulusan tingkat PT', rumus: '−( (TS-1 − TS-2) / TS-2 + (TS − TS-1) / TS-1 ) / 2 × 100, memakai jumlah semua prodi', sumber: `${L3C('12A')}; cara hitung ${PP}`, ambang: '< 20%', ket: 'Dihitung dari jumlah lulusan semua prodi per tahun, bukan rata-rata kolom (8).', tren: true }, penurunan(['ts2', 'ts1', 'ts'].map(k => tot(id, k))), n => n < 20)]
    case 'L09':
    case 'L10': {
      const [b, k, h] = id === 'L09' ? ['ts3', 'a_ts3', '1'] : ['ts2', 'a_ts2', '2']
      return [buat({ kode: 'PKMTK', nama: `Kelulusan tepat masa tempuh, ${id === 'L09' ? 'Sarjana' : 'Diploma Tiga'}`, rumus: `f${h} / d${h} × 100`, sumber: `${L3C('12A')}; rumus f/d dari Lampiran PerBAN-PT 23/2022 (PTW) dan 18/2024 (PK1MTK)`, ambang: '> 35%', ket: `d${h} = mahasiswa masuk angkatan ${id === 'L09' ? 'TS-3' : 'TS-2'}, f${h} = yang lulus s.d. akhir TS. Butir 12A menilai rerata tiga angkatan; tabel ini hanya memuat satu angkatan, jadi angka dua angkatan lain dihitung terpisah.` }, per(sel(id, b, 'lulus'), sel(id, b, k)), n => n > 35)]
    }
    case 'L11':
    case 'L12': {
      const s1 = id === 'L11'
      const satu = (b: string, kolom: string[], angkatan: string, khusus: boolean): Indikator => {
        const awal = kolom.map(k => sel(id, b, k)).find(n => !Number.isNaN(n)) ?? NaN
        return buat({ kode: khusus ? `PK2MTK (${angkatan})` : 'PK2MTK', nama: `Kelulusan ≤ 2× masa tempuh, ${s1 ? 'Sarjana' : 'Diploma Tiga'} angkatan ${angkatan}`, rumus: `Lulusan s.d. akhir TS / mahasiswa awal angkatan ${angkatan} × 100`, sumber: `${L3C('12A')}; cara hitung Lampiran PerBAN-PT 18/2024 (PK2MTK)`, ambang: '> 60%', ket: khusus ? 'Khusus prodi yang mulai menerima mahasiswa pada tahun akademik 2023/2024.' : `Butir 12A memakai angkatan ${angkatan} dan rerata tiga angkatan; tabel ini memuat data per angkatan pada saat TS.${s1 ? ' Mahasiswa awal = sel a1, atau kolom awal TS-6 bila a1 kosong.' : ''}` }, per(sel(id, b, 'lulus'), awal), n => n > 60)
      }
      const utama = s1 ? satu('ts6', ['a_ts7', 'a_ts6'], 'TS-6', false) : satu('ts4', ['a_ts4'], 'TS-4', false)
      const khusus = s1 ? satu('ts7', ['a_ts7'], 'TS-7', true) : satu('ts5', ['a_ts5'], 'TS-5', true)
      return khusus.nilai ? [utama, khusus] : [utama]
    }
    case 'L15': {
      const ppm = (tahun: string[], label: string, ket: string) =>
        buatLengkap(['ts4', 'ts3', 'ts2', 'ts1', 'ts'], { kode: `PPM ${label}`, nama: `Rerata penurunan mahasiswa baru tingkat PT, ${label}`, rumus: `Rata-rata penurunan tahunan ${tahun.length === 5 ? 'TS-4 → TS-3 → TS-2 → TS-1 → TS' : 'TS-2 → TS-1 → TS'}, memakai jumlah semua prodi`, sumber: `${L3C('15A')}; cara hitung ${PP}`, ambang: '< 20%', ket, tren: true }, penurunan(tahun.map(k => tot(id, k))), n => n < 20)
      return [ppm(['ts2', 'ts1', 'ts'], '3 tahun', 'Rentang yang disebut butir 15A.'), ppm(['ts4', 'ts3', 'ts2', 'ts1', 'ts'], '5 tahun', 'Rentang kolom Tabel 2c.')]
    }
    case 'L16':
      return [{ kode: 'PMAP', nama: 'Persentase mahasiswa aktif berprestasi saat TS', rumus: 'Mahasiswa peraih peringkat 1, 2, 3 saat TS / mahasiswa aktif TS × 100', sumber: L3C('15A'), nilai: '', ambang: '> 0,01%', ket: 'Tidak dihitung otomatis: tabel ini mencatat kegiatan selama 3 tahun, bukan jumlah mahasiswa saat TS. Penyebutnya ada di Tabel II-1.A.1 kolom (5).' }]
    case 'L17':
      return [
        buatLengkap(['total', 'lulusan'], { kode: 'PLLK', nama: 'Persentase lulusan terserap', rumus: 'Jumlah kolom (6) / jumlah kolom (3) × 100', sumber: L3C('15A'), ambang: '> 20%' }, per(tot(id, 'total'), tot(id, 'lulusan')), n => n > 20),
        buatLengkap(['resp', 'lulusan'], { kode: 'Responden', nama: 'Persentase responden tracer study', rumus: 'Jumlah kolom (4) / jumlah kolom (3) × 100', sumber: 'Panduan LKPT, keterangan 4', ambang: 'minimal 50%' }, per(tot(id, 'resp'), tot(id, 'lulusan')), n => n >= 50),
      ]
    case 'L19':
      return [buat({ kode: 'RLP', nama: 'Rasio luaran publikasi per dosen tetap', rumus: '(NA2 + NA3 + NA4 + NB2 + NB3 + NC2 + NC3 + ND) / NDT × 100', sumber: L3C('18C'), ambang: '≥ 100%', ket: `Hasil ini belum memuat ND (buku ber-ISBN) karena tidak ada di tabel panduan. NA1, NB1, dan NC1 tidak dihitung. ${ketNdt}` }, per(jml(id, ['na2', 'na3', 'na4', 'nb2', 'nb3', 'nc_nas', 'nc_intl'], 'jumlah'), ndt), n => n >= 100)]
    case 'L20':
      return [RRD(), GAB()]
    case 'L21':
      return [RHKI(), GAB()]
  }
  return []
}

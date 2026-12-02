/**
 * Logika izin server-side + akses data statis akreditasi.
 * Port dari sistem perm() aplikasi asli — sekarang DIEKSEKUSI DI SERVER.
 */
import raw from '@/data/accreditation.json'

/** Rumus hitung resmi (Lampiran 3c/4a/4b) beserta definisi variabel & ambang Unggul. */
export interface RumusDef {
  nama: string
  rumus: string
  variabel: string[]
  ambang: string
  tabel?: string
}

export interface InsIndicator {
  kode: string
  nama: string
  kriteria: string
  sasaran: string
  /** Rumusan indikator (kolom "Indikator" Lampiran 3c). */
  indikator: string
  /** Dasar regulasi (kolom "Justifikasi" Lampiran 3c). */
  justifikasi: string
  /** Aspek penilaian lengkap (Lampiran 3c PTS Akademik Unggul). */
  aspek: string
  sumber_data: string
  /** Deskripsi pemenuhan indikator Unggul (Lampiran 3c). */
  ambang_u: string
  sp_u: boolean
  /** Petunjuk penulisan narasi LED (Lampiran 4a). */
  panduan_led: string
  tabel_lkpt: string
  /** Rentang data/tahun yang dipakai (TS, TS-2 s.d. TS, dst.). */
  periode: string
  rumus: RumusDef[]
  tanya: string[]
  kunci: string[]
  bukti_saran: string[]
  kerangka: string
}

export const KR = raw.KR as [string, string][]
export const ST = raw.ST as string[]
export const BLN = raw.BLN as string[]
export const BUKTI = raw.BUKTI as Record<string, string[]>
export const INS = raw.INS as unknown as InsIndicator[]
export const LKPT = raw.LKPT as [string, string, string, string, string, string, string][]
export const NASKAH = raw.NASKAH as [string, string, number | null, string][]

/** Operasi hitung otomatis: sum = jumlah kolom; div = a/b; pct = a/b×100; drop = (a−b)/a×100. */
export interface LkptAuto {
  op: 'sum' | 'div' | 'pct' | 'drop'
  of: string[]
  /** Awalan tampilan, mis. "1 : " untuk rasio. */
  prefix?: string
}
/** Hitung footer: sum/avg/count (jumlah sel terisi, mis. tanda √) atau operasi atas jumlah kolom. */
export type LkptCalc = 'sum' | 'avg' | 'count' | LkptAuto

/** Definisi satu kolom isian tabel LKPT (mengikuti format resmi Panduan LKPT IAPT 4.1). */
export interface LkptCol {
  key: string
  label: string
  /** Header bergrup (mis. "Akademik", "Pendidikan Tertinggi", "Tingkat"). */
  group?: string
  /** true = isian angka (rata kanan, lebar ramping). */
  num?: boolean
  /** Lebar minimum kolom (px). */
  w?: number
  /** Kolom dihitung otomatis (tidak diisi manual). */
  auto?: LkptAuto
}
/** Definisi baris tetap (mode fixed). */
export interface LkptRowDef {
  key: string
  label: string
  /** Penanda resmi pada kolom jumlah, mis. "NA =", "NPT =". */
  tag?: string
  /** Kunci kolom yang tidak boleh diisi (sel diarsir abu seperti tabel resmi). */
  disable?: string[]
}
/** Spesifikasi grid isian per tabel LKPT. */
export interface LkptGridSpec {
  mode: 'fixed' | 'dynamic'
  /** Judul kolom label baris (mode fixed), mis. "Status dan Peringkat Akreditasi". */
  firstCol?: string
  /** Kolom tempat penanda tag baris ditempel (default: kolom "jumlah"). */
  tagCol?: string
  /** Jumlah baris awal untuk mode dynamic. */
  minRows?: number
  rows?: LkptRowDef[]
  columns: LkptCol[]
  /** Baris penutup (Jumlah/Rata-rata/Total). calc: perhitungan otomatis isi kolom di atasnya.
   *  editable: daftar key kolom yang dirender sebagai ISIAN MANUAL (bukan otomatis). */
  footer?: {
    label?: string
    labelSpan?: number
    cells?: Record<string, string>
    calc?: Record<string, LkptCalc>
    editable?: string[]
  }
  /** Huruf penanda resmi pada sel tertentu, mis. d1 =, e1 =, f1 =. */
  cellTags?: { row: string; col: string; tag: string }[]
  /** Dropdown pilihan tambahan (khusus L18: pilihan bidang diferensiasi misi). */
  picker?: { key: string; label: string; options: string[] }
}
export const LKPT_GRID = raw.LKPT_GRID as unknown as Record<string, LkptGridSpec>
/** Petunjuk resmi per tabel LKPT (Lampiran 4b) + periode data + rumus terkait. */
export interface LkptGuide {
  petunjuk: string
  periode: string
  rumus: RumusDef[]
}
export const LKPT_GUIDE = raw.LKPT_GUIDE as Record<string, LkptGuide>
export const IDN = raw.IDN as [string, string][]
export const UNCOUNTED = raw.UNCOUNTED as string[]
export const NK_KR = raw.NK_KR as Record<string, string>
export const KRITERIA_LIST = KR.map(k => k[0])

export const JADWAL_STATUS = ['Rencana', 'Berjalan', 'Selesai']

/** Kode tampilan kriteria: "Budaya Mutu" -> "K.1" */
export const krKode = (kriteria: string) => (KR.find(x => x[0] === kriteria) || [])[1] || ''
/** Warna kriteria K.1–K.6 (urutan sama dengan KR) */
export const krColor = (kriteria: string) => KR.findIndex(x => x[0] === kriteria)
export const KR_HEX = ['#1f3c94', '#0f6f8f', '#6a3fb5', '#b8572c', '#9a7410', '#2f7a3a']

/**
 * Pemilik akun per kriteria — dipakai pesan popup larangan:
 * "Bagian ini diisi oleh akun <owner>."
 */
export const OWNER: Record<string, string> = {
  'Budaya Mutu': 'ppmk1',
  'Relevansi Pendidikan': 'ppmk21',
  'Relevansi Penelitian': 'ppmk22',
  'Relevansi PkM': 'ppmk23',
  Akuntabilitas: 'ppmk3',
  'Diferensiasi Misi': 'ppmk4',
}

/** Konteks percobaan akses yang ditolak — menentukan isi popup. */
export type DenyCtx =
  | { kind: 'isian'; kode: string; kr: string }
  | { kind: 'naskah'; id: string; nama: string }
  | { kind: 'admin'; nama: string }

export interface SessionLike {
  username: string
  role: string
  kriteria: string
}

/**
 * Cek izin tulis untuk satu path kategori/itemKey.
 * - admin: penuh ke semuanya (isian, lkpt, naskah, profil, jadwal)
 * - user : hanya kriteria miliknya untuk isian & naskah terkait; LKPT terbuka
 *          (sesuai perilaku asli: kolaboratif antar kriteria)
 */
export function canWrite(acc: SessionLike, category: string, itemKey: string): boolean {
  if (acc.role === 'admin') return true
  if (category === 'lkpt') return true // LKPT kolaboratif antar kriteria (sesuai aplikasi asli)
  if (category === 'isian') {
    const it = INS.find(x => x.kode === itemKey)
    return !!it && it.kriteria === acc.kriteria
  }
  if (category === 'naskah') return NK_KR[itemKey] === acc.kriteria
  return false // profil & jadwal: hanya admin
}

/** Validasi payload JSON (maks 200 KB) untuk mencegah abuse. */
export function sanitizePayload(data: unknown): string | null {
  if (data === null || data === undefined || typeof data !== 'object') return null
  try {
    const json = JSON.stringify(data)
    if (json.length > 200_000) return null
    JSON.parse(json) // round-trip valid
    return json
  } catch {
    return null
  }
}

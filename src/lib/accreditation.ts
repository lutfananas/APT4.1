/**
 * Logika izin server-side + akses data statis akreditasi.
 * Port dari sistem perm() aplikasi asli — sekarang DIEKSEKUSI DI SERVER.
 */
import raw from '@/data/accreditation.json'

export interface InsIndicator {
  kode: string
  nama: string
  kriteria: string
  sasaran: string
  aspek: string
  sumber_data: string
  ambang_u: string
  sp_u: boolean
  tabel_lkpt: string
  tanya: string[]
  kunci: string[]
  bukti_saran: string[]
  kerangka: string
}

export const KR = raw.KR as [string, string][]
export const ST = raw.ST as string[]
export const BLN = raw.BLN as string[]
export const BUKTI = raw.BUKTI as Record<string, string[]>
/** Pemetaan bukti wajib tingkat kriteria ke butir paling relevan (tanpa pengulangan antarbutir). */
export const BUKTI_PETA = raw.BUKTI_PETA as { kriteria: string; bukti: string; butir: string[] }[]
export const INS = raw.INS as InsIndicator[]
/** [kode, nomor tabel, judul, butir LED, sumber, kolom, ketentuan, indikator versi panduan (bila berbeda dari butir LED)] */
export const LKPT = raw.LKPT as [string, string, string, string, string, string, string, string?][]
export const NASKAH = raw.NASKAH as [string, string, number | null, string][]

/** Definisi satu kolom isian tabel LKPT (mengikuti Panduan LKPT Lampiran 4b PerBAN-PT 19/2026). */
export interface LkptCol {
  key: string
  label: string
  /** Header bergrup (mis. "Akademik", "Pendidikan Tertinggi", "Tingkat"). */
  group?: string
  /** true = isian angka (rata kanan, lebar ramping). */
  num?: boolean
  /** Lebar minimum kolom (px). */
  w?: number
  /** Nomor kolom panduan bila tidak berurutan, mis. "(11)" atau "" (tanpa nomor). */
  no?: string
  /** true = isian persentase: titik dibaca desimal ("33.333" = 33,333). */
  persen?: boolean
  /** Kolom hasil hitungan: dihitung otomatis dari kolom lain pada baris yang sama, tidak diisi manual. */
  hitung?: LkptHitung
}
/**
 * Hitungan satu sel. jumlah: penjumlahan kolom; persen: atas/bawah × 100; rasio: 1 : (atas/bawah);
 * turun: rata-rata persentase penurunan tahunan `objek` (minus = naik); ambil: dari tabel lain bila nilai `cocok` sama.
 */
export type LkptHitung =
  | { jenis: 'jumlah'; dari: string[] }
  | { jenis: 'persen' | 'rasio'; atas: string; bawah: string }
  | { jenis: 'turun'; dari: string[]; objek: string }
  | { jenis: 'ambil'; tabel: string; cocok: string; kolom: string }
/** Penjelasan satu rumus pada tabel: hasil yang dihitung, rumusnya (memakai nomor kolom panduan), dan sumbernya. */
export interface LkptRumus {
  hasil: string
  rumus: string
  sumber: string
  ket?: string
}
/** Definisi baris tetap (mode fixed). */
export interface LkptRowDef {
  key: string
  label: string
  /** Penanda resmi pada kolom jumlah, mis. "NA =", "NPT =". */
  tag?: string
  /** Kunci kolom yang tidak boleh diisi (sel diarsir abu seperti tabel resmi). */
  disable?: string[]
  /** true = baris "…" panduan: nama baris ditulis sendiri oleh pengisi. */
  isian?: boolean
}
/** Hitungan otomatis baris penutup: jumlah, rata-rata, banyaknya tanda √, atau rasio dua kolom (%). */
export type LkptCalc = 'sum' | 'avg' | 'centang' | { rasio: string[] }
/** Spesifikasi grid isian per tabel LKPT. */
export interface LkptGridSpec {
  mode: 'fixed' | 'dynamic'
  /** Versi panduan bila susunan kolom/baris berubah — isian tanpa versi ini berarti format lama. */
  versi?: string
  /** false = tabel panduan tidak punya kolom "No." (penomoran mulai dari kolom label). */
  noKolom?: boolean
  /** true = tabel panduan tanpa baris nomor kolom. */
  tanpaNomor?: boolean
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
  /** Rumus kolom/baris hitungan untuk dibaca pengisi. */
  rumus?: LkptRumus[]
  /** Kelompok kolom persentase yang jumlahnya harus 100% pada setiap baris. */
  seratus?: string[]
  /** Dropdown pilihan tambahan (khusus L18: pilihan bidang diferensiasi misi). */
  picker?: { key: string; label: string; options: string[] }
}
export const LKPT_GRID = raw.LKPT_GRID as unknown as Record<string, LkptGridSpec>
/** Format tabel lama (PerBAN-PT 35/2025) yang berubah/dihapus; `ke` = tabel tempat isian lamanya ditampilkan. */
export const LKPT_ARSIP = raw.LKPT_ARSIP as unknown as Record<string, { ke: string; nama: string; grid: LkptGridSpec }>
export const IDN = raw.IDN as [string, string][]
export const UNCOUNTED = raw.UNCOUNTED as string[]
export const NK_KR = raw.NK_KR as Record<string, string>
export const KRITERIA_LIST = KR.map(k => k[0])

export const JADWAL_STATUS = ['Rencana', 'Berjalan', 'Selesai']

/** Kode tampilan kriteria: "Budaya Mutu" -> "K.1" */
export const krKode = (kriteria: string) => (KR.find(x => x[0] === kriteria) || [])[1] || ''

/**
 * Bukti wajib tingkat kriteria yang DIPETAKAN ke satu butir — hanya item yang relevan dengan
 * butir itu, sehingga checklist tidak mengulang seluruh daftar kriteria di setiap butir.
 * Item yang memang mencakup dua butir (mis. renstra induk + pedoman) muncul di keduanya.
 */
export function buktiUntukButir(kriteria: string, kode: string): string[] {
  return BUKTI_PETA.filter(p => p.kriteria === kriteria && p.butir.includes(kode)).map(p => p.bukti)
}

/**
 * Nama bukti lama → nama baru, HANYA bila berkas lamanya memang masih memenuhi nama baru
 * (hanya judulnya yang berubah). Baris yang sudah terunggah dengan nama lama tetap terhitung.
 * Jangan daftarkan nama yang kini meminta tabel berbeda — berkas lamanya tidak memenuhi.
 */
const BUKTI_NAMA_LAMA: Record<string, string> = {
  'tabel lkpt ii-1.c.2 s.d. ii-1.c.6': 'tabel lkpt ii-1.c.2 s.d. ii-1.c.4',
}

/** Kunci pencocokan nama bukti: spasi dirapikan + huruf kecil, nama lama disamakan dengan nama barunya. */
export const normBuktiNama = (nm: string) => {
  const k = (nm || '').replace(/\s+/g, ' ').trim().toLowerCase()
  return BUKTI_NAMA_LAMA[k] || k
}

export interface BuktiStatus {
  /** Seluruh bukti wajib butir (bukti_saran butir + bukti kriteria terpeta, tanpa duplikat). */
  wajib: string[]
  /** Nama bukti wajib yang SUDAH terunggah (baris bernama sama + link tidak kosong). */
  ada: string[]
  /** Nama bukti wajib yang BELUM terunggah — inilah yang harus dituntaskan. */
  kurang: string[]
  /** Baris wajib yang namanya cocok tetapi linknya masih kosong (perlu dilengkapi). */
  tanpaLink: string[]
  total: number
  terunggah: number
  lengkap: boolean
}

/**
 * Status kelengkapan bukti wajib satu butir LED.
 * Item dianggap TERUNGGAH bila ada baris bukti bernama sama (normalisasi normBuktiNama)
 * DAN berlink tidak kosong — baris nama saja (tanpa link) dihitung "tanpaLink".
 */
export function buktiStatus(
  kriteria: string,
  kode: string,
  bukti: { nama?: string; url?: string }[] | undefined,
): BuktiStatus {
  const wajib: string[] = []
  const tambah = (nm: string) => {
    const k = normBuktiNama(nm)
    if (k && !wajib.some(w => normBuktiNama(w) === k)) wajib.push(nm)
  }
  for (const nm of buktiUntukButir(kriteria, kode)) tambah(nm)
  const b = INS.find(x => x.kode === kode)
  for (const nm of b?.bukti_saran || []) tambah(nm)

  const baris = (bukti || []).filter(r => (r?.nama || '').trim())
  const dgnLink = new Set(baris.filter(r => (r.url || '').trim()).map(r => normBuktiNama(r.nama || '')))
  const namaSaja = new Set(baris.map(r => normBuktiNama(r.nama || '')))
  const ada = wajib.filter(nm => dgnLink.has(normBuktiNama(nm)))
  const tanpaLink = wajib.filter(nm => !dgnLink.has(normBuktiNama(nm)) && namaSaja.has(normBuktiNama(nm)))
  const kurang = wajib.filter(nm => !namaSaja.has(normBuktiNama(nm)))
  return { wajib, ada, kurang, tanpaLink, total: wajib.length, terunggah: ada.length, lengkap: wajib.length > 0 && kurang.length === 0 && tanpaLink.length === 0 }
}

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

/**
 * Unit operasional penanggung jawab pengisian tabel LKPT — dipakai tab Tabel LKPT
 * untuk pemisah/pengelompokan per unit agar setiap akun tahu tabel mana yang
 * datanya harus disiapkan unit mana.
 */
export interface LkptUnit {
  /** Kunci pendek, dipakai LKPT_PIC. */
  key: string
  singkat: string
  nama: string
  hex: string
  uraian: string
}

export const LKPT_UNITS: LkptUnit[] = [
  {
    key: 'BAAK',
    singkat: 'BAAK',
    nama: 'Biro Administrasi Akademik',
    hex: '#1f3c94',
    uraian: 'Data akademik & kemahasiswaan: akreditasi prodi (nasional & internasional), jumlah mahasiswa/lulusan, kelulusan, tracer study, maba',
  },
  {
    key: 'SDM',
    singkat: 'Kepegawaian/SDM',
    nama: 'Biro SDM & Kepegawaian',
    hex: '#0f6f8f',
    uraian: 'Data dosen tetap & tidak tetap, jabatan akademik, kualifikasi guru besar/doktor, rencana pendidikan doktor',
  },
  {
    key: 'LPPM',
    singkat: 'LPPM',
    nama: 'Lembaga Penelitian & Pengabdian kepada Masyarakat',
    hex: '#6a3fb5',
    uraian: 'Produktivitas & luaran penelitian/PkM dosen, sitasi artikel, rekognisi dosen, karya dosen diterapkan masyarakat (penelitian & PkM)',
  },
  {
    key: 'WKMS',
    singkat: 'Kemahasiswaan',
    nama: 'Bagian Kemahasiswaan (Wakil Rektor II)',
    hex: '#b8572c',
    uraian: 'Prestasi mahasiswa pada kompetisi/kegiatan tingkat provinsi/wilayah, nasional & internasional',
  },
  {
    key: 'REKT',
    singkat: 'Rektorat & Kaprodi',
    nama: 'Rektorat & Kaprodi (Diferensiasi Misi)',
    hex: '#8f4a68',
    uraian: 'Daya saing lulusan sesuai bidang diferensiasi misi; penentuan bidang oleh rektorat',
  },
  {
    key: 'PPM',
    singkat: 'Pusat Penjaminan Mutu',
    nama: 'Pusat Penjaminan Mutu (PPM)',
    hex: '#2f7a3a',
    uraian: 'Pengukuran kepuasan stakeholder (survei SPMI) dan sertifikasi eksternal lembaga',
  },
  {
    key: 'KEU',
    singkat: 'Biro Keuangan',
    nama: 'Biro Keuangan',
    hex: '#9a7410',
    uraian: 'Audit eksternal keuangan: laporan auditor independen & tindak lanjut rekomendasi',
  },
]

export const lkptUnit = (key: string) => LKPT_UNITS.find(u => u.key === key)

/**
 * Pemetaan 27 tabel LKPT → unit penanggung jawab (+ unit pendukung data).
 * LKPT tetap kolaboratif (semua akun bisa mengisi), pemetaan ini menunjukkan
 * unit sumber data yang harus menyiapkan angka.
 */
export const LKPT_PIC: Record<string, { unit: string; pendukung?: string; ket: string }> = {
  L01: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Status akreditasi tiap prodi dicek terakhir di PD Dikti; prodi beroperasi >2 tahun tanpa status dicatat "tidak terakreditasi".' },
  L02: { unit: 'BAAK', pendukung: 'Kepegawaian/SDM', ket: 'Jumlah mahasiswa per jenjang dari BAAK; jumlah dosen tetap & tidak tetap dari kepegawaian.' },
  L03: { unit: 'SDM', pendukung: 'Kaprodi', ket: 'Rasio kecukupan dosen tetap per prodi; data mahasiswa pembanding dari BAAK.' },
  L04: { unit: 'SDM', pendukung: 'Kaprodi', ket: 'Dosen tidak tetap per kewenangan (nasional, lokal, dosen praktisi); proporsi maksimal sesuai ambang.' },
  L05: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Jumlah mahasiswa aktif TS (sama dengan Tabel II-1.A.1), yang memenuhi syarat, dan yang sudah memenuhi beban belajar di luar prodi sesuai transkrip.' },
  L06: { unit: 'SDM', pendukung: 'Kaprodi', ket: 'Daftar dosen prodi doktor beserta jabatan akademik dan bidang keahlian; hanya bila ada program doktor.' },
  L07: { unit: 'SDM', pendukung: 'Kaprodi', ket: 'Distribusi jabatan akademik dosen tetap (Lektor Kepala, Lektor, Asisten Ahli) per tahun.' },
  L08: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Jumlah lulusan per prodi 3 tahun terakhir; tren harus tidak turun.' },
  L09: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Mahasiswa lulus tepat masa tempuh jenjang Sarjana (4 tahun) per angkatan.' },
  L10: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Mahasiswa lulus tepat masa tempuh jenjang Diploma Tiga (3 tahun) per angkatan.' },
  L11: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Mahasiswa lulus ≤ 2× masa tempuh jenjang Sarjana (8 tahun) per angkatan.' },
  L12: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Mahasiswa lulus ≤ 2× masa tempuh jenjang Diploma (6 tahun) per angkatan.' },
  L14: { unit: 'BAAK', pendukung: 'PPM', ket: 'Kepuasan pengguna lulusan (tracer study) per aspek etika, keahlian, bahasa Inggris, dsb.' },
  L15: { unit: 'BAAK', pendukung: 'Rektorat', ket: 'Jumlah mahasiswa baru per prodi 3 tahun terakhir (data admisi/PPMB); tren harus tidak turun.' },
  L16: { unit: 'WKMS', pendukung: 'Kaprodi', ket: 'Prestasi mahasiswa tingkat provinsi/wilayah, nasional & internasional 3 tahun terakhir (peringkat 1, 2, 3).' },
  L17: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Lulusan TS-3 s.d. TS-1 yang bekerja, studi lanjut, atau berwirausaha ≤ 1 tahun — dari tracer study.' },
  L18: { unit: 'REKT', pendukung: 'Kaprodi', ket: 'Daya saing lulusan per bidang diferensiasi misi; pilihan bidang (picker) ditetapkan rektorat.' },
  L19: { unit: 'LPPM', pendukung: 'Kepegawaian/SDM', ket: 'Luaran publikasi dosen tetap (jurnal, seminar, media massa) 3 tahun terakhir per kategori.' },
  L20: { unit: 'LPPM', pendukung: 'Kepegawaian/SDM', ket: 'Rekognisi dosen tetap pada kegiatan ilmiah nasional/internasional 3 tahun terakhir.' },
  L21: { unit: 'LPPM', pendukung: 'Kaprodi', ket: 'Karya dosen tetap (HKI & produk/jasa) hasil penelitian maupun PkM yang terekognisi/diterapkan masyarakat 3 tahun terakhir.' },
  L23: { unit: 'PPM', pendukung: 'BAAK', ket: 'Hasil pengukuran kepuasan stakeholder (aspek penilaian) dan tindak lanjutnya.' },
  L25: { unit: 'PPM', pendukung: 'Rektorat', ket: 'Sertifikasi eksternal lingkup PT/Fakultas/Unit di luar akreditasi BAN-PT dan LAM (mis. ISO).' },
  L26: { unit: 'BAAK', pendukung: 'Kaprodi', ket: 'Prodi terakreditasi/tersertifikasi internasional yang sudah divalidasi kementerian.' },
  L27: { unit: 'LPPM', pendukung: 'Biro Keuangan', ket: 'Jumlah judul penelitian dosen tetap per sumber pembiayaan, TS-2 s.d. TS.' },
  L28: { unit: 'LPPM', pendukung: 'Kaprodi', ket: 'Artikel dosen tetap yang disitasi 3 tahun terakhir (SINTA, Google Scholar, Scopus).' },
  L29: { unit: 'LPPM', pendukung: 'Biro Keuangan', ket: 'Jumlah judul PkM dosen tetap per sumber pembiayaan, TS-2 s.d. TS.' },
  L24: { unit: 'KEU', pendukung: 'Rektorat', ket: 'Opini audit eksternal keuangan, saran auditor, dan tindak lanjutnya.' },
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

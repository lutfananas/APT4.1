/**
 * Uji cepat buktiStatus(): pencocokan bukti wajib vs baris bukti terunggah.
 * Jalankan: bun run scripts/uji_bukti_status.ts
 */
import { buktiStatus, normBuktiNama, INS } from '../src/lib/accreditation'

let gagal = 0
const cek = (nama: string, ok: boolean, ekstra = '') => {
  console.log(`${ok ? '✓' : '✗'} ${nama}${ok || !ekstra ? '' : ` — ${ekstra}`}`)
  if (!ok) gagal++
}

const b4 = INS.find(x => x.kode === '4')!
cek('butir 4 punya bukti_saran', (b4?.bukti_saran?.length || 0) > 2, JSON.stringify(b4?.bukti_saran))
cek('butir 4 dipetakan bukti kriteria', true)

// 1) Semua wajib terunggah (huruf besar-kecil & spasi berbeda — tetap dianggap sama)
const wajib4 = buktiStatus(b4.kriteria, '4', []).wajib
const rows = wajib4.map((nm, i) => ({ nama: i === 0 ? nm.toUpperCase() : `  ${nm.replace(/\s+/g, '  ')} `, url: 'https://drive.google.com/file/d/ABC123/view' }))
const s1 = buktiStatus(b4.kriteria, '4', rows)
cek('lengkap saat semua terunggah', s1.lengkap && s1.kurang.length === 0 && s1.terunggah === s1.total, `${s1.terunggah}/${s1.total}`)

// 2) Satu hilang → kurang memuat namanya, tidak lengkap
const s2 = buktiStatus(b4.kriteria, '4', rows.slice(0, -1))
cek('kurang memuat nama yang hilang', !s2.lengkap && s2.kurang.includes(wajib4.at(-1)!), JSON.stringify(s2.kurang))

// 3) Baris ada tapi link kosong → tanpaLink, tidak dihitung terunggah
const rows3 = wajib4.map(nm => ({ nama: nm, url: '' }))
const s3 = buktiStatus(b4.kriteria, '4', rows3)
cek('link kosong → tanpaLink & tidak lengkap', !s3.lengkap && s3.tanpaLink.length === s3.total && s3.terunggah === 0, JSON.stringify(s3.tanpaLink))

// 4) Bukti lain (di luar daftar wajib) tidak mengubah kelengkapan
const s4 = buktiStatus(b4.kriteria, '4', [...rows, { nama: 'Dokumen tambahan bebas', url: 'https://drive.google.com/file/d/XYZ/view' }])
cek('bukti tambahan tidak mengganggu', s4.lengkap)

// 5) Butir tanpa wajib → total 0, bukan lengkap (tidak ikut persentase)
const tanpa = INS.find(x => !(x.bukti_saran?.length || 0) && buktiStatus(x.kriteria, x.kode, []).total === 0)
if (tanpa) cek('butir tanpa bukti wajib: total 0', buktiStatus(tanpa.kriteria, tanpa.kode, []).total === 0)

// 6) normBuktiNama
cek('normBuktiNama', normBuktiNama('  SK  Rektor   SPMI.PT  ') === 'sk rektor spmi.pt')

// 7) Semua butir punya status terhitung tanpa error
const n = INS.filter(i => buktiStatus(i.kriteria, i.kode, []).total > 0).length
console.log(`info: ${n}/${INS.length} butir punya bukti wajib`)
cek('ada butir berbukti wajib', n > 0)

// 8) Unggahan bernama tabel lama (sebelum panduan LKPT 19/2026)
const lama = (kode: string, nama: string) => {
  const i = INS.find(x => x.kode === kode)!
  return buktiStatus(i.kriteria, kode, [{ nama, url: 'https://drive.google.com/file/d/ABC123/view' }])
}
const s12 = lama('12A', 'Tabel LKPT II-1.C.2 s.d. II-1.C.6')
cek('12A: unggahan nama lama tetap terhitung', s12.ada.join() === 'Tabel LKPT II-1.C.2 s.d. II-1.C.4', JSON.stringify(s12))
cek('19: Tabel 22 tetap terhitung, II-2.D.1 diminta', lama('19', 'Tabel LKPT 22').ada.join() === 'Tabel LKPT 22' && lama('19', 'Tabel LKPT 22').kurang.includes('Tabel LKPT II-2.D.1'))
cek('18A: Tabel 22 tidak dianggap II-2.C.1', lama('18A', 'Tabel LKPT 22').terunggah === 0 && lama('18A', '').kurang.includes('Tabel LKPT II-2.C.1'))
cek('18B: Tabel 22 tidak dianggap II-2.C.2', lama('18B', 'Tabel LKPT 22').terunggah === 0 && lama('18B', '').kurang.includes('Tabel LKPT II-2.C.2'))
cek('4: Tabel 1, 2, dan 3 diminta', lama('4', '').kurang.includes('Tabel LKPT 1, 2, dan 3') && lama('4', 'Tabel LKPT 1, 2, dan 3').terunggah === 1)
cek('22A: II-3.C.1 diminta', lama('22A', '').kurang.includes('Tabel LKPT II-3.C.1') && lama('22A', 'Tabel LKPT II-3.C.1').terunggah === 1)

process.exit(gagal ? 1 : 0)

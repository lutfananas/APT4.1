/**
 * Verifikasi data riil: hitung status kelengkapan bukti per butir dari /api/state produksi
 * memakai fungsi yang SAMA dengan yang dipakai aplikasi (buktiStatus).
 * Jalankan: bun run scripts/cek_produksi_bukti.ts /tmp/state.json
 */
import { buktiStatus, INS, krKode } from '../src/lib/accreditation'

const state = JSON.parse(await Bun.file(process.argv[2]!).text()) as { data: { isian: Record<string, { bukti?: { nama?: string; url?: string }[] }> } }
const isian = state.data?.isian || {}

const st = INS.map(i => ({ i, s: buktiStatus(i.kriteria, i.kode, isian[i.kode]?.bukti) }))
const berwajib = st.filter(x => x.s.total > 0)
const lengkap = berwajib.filter(x => x.s.lengkap)
const belum = berwajib.filter(x => !x.s.lengkap).sort((a, b) => b.s.kurang.length + b.s.tanpaLink.length - (a.s.kurang.length + a.s.tanpaLink.length))

console.log(`Butir berbukti wajib : ${berwajib.length}/${INS.length}`)
console.log(`Bukti LENGKAP (hijau): ${lengkap.length}/${berwajib.length}`)
console.log(`Belum lengkap        : ${belum.length}`)
console.log('\nContoh butir LENGKAP (tampil hijau):')
for (const { i, s } of lengkap.slice(0, 5)) console.log(`  ${krKode(i.kriteria)} · butir ${i.kode} ${i.nama} — ${s.terunggah}/${s.total} ✓`)
console.log('\nContoh butir BELUM LENGKAP (badge kuning + daftar merah):')
for (const { i, s } of belum.slice(0, 8)) {
  const belumNama = [...s.kurang, ...s.tanpaLink]
  console.log(`  butir ${i.kode} ${i.nama} — ${s.terunggah}/${s.total} — belum: ${belumNama.slice(0, 2).join(' | ')}${belumNama.length > 2 ? ` (+${belumNama.length - 2} lagi)` : ''}`)
}
if (!lengkap.length && !belum.length) console.log('(belum ada baris bukti tersimpan — semua badge tampil merah/kuning)')

/**
 * Uji tabel LKPT format Panduan Lampiran 4b PerBAN-PT 19/2026: struktur data, hitungan otomatis,
 * pemindahan isian format lama, dan bolak-balik template Excel.
 * Jalankan: bun run scripts/uji_lkpt.ts
 */
import { INS, LKPT, LKPT_ARSIP, LKPT_GRID, LKPT_PIC, LKPT_UNITS } from '../src/lib/accreditation'
import { hitungPenutup, LABEL_KEY, muatIsian, nomorKolom, parseAngka } from '../src/lib/lkpt-hitung'
import { bacaTemplateLkpt, buatTemplateLkpt } from '../src/lib/lkpt-excel'
import { GDRIVE } from '../functions/api/gdrive_folders'
import { konteksAplikasi, type AppDB } from '../functions/api/ai'

let gagal = 0
const cek = (nama: string, ok: boolean, ekstra: unknown = '') => {
  console.log(`${ok ? '✓' : '✗'} ${nama}${ok ? '' : ` — ${JSON.stringify(ekstra)}`}`)
  if (!ok) gagal++
}

// ---- struktur
cek('27 tabel', LKPT.length === 27, LKPT.length)
for (const [id, , , butir] of LKPT) {
  const g = LKPT_GRID[id]
  const keys = g.columns.map(c => c.key)
  const rk = (g.rows || []).map(r => r.key)
  const masalah: string[] = []
  if (new Set(keys).size !== keys.length || new Set(rk).size !== rk.length) masalah.push('kunci ganda')
  for (const k of [...Object.keys(g.footer?.calc || {}), ...Object.keys(g.footer?.cells || {}), ...(g.rows || []).flatMap(r => r.disable || []), ...(g.cellTags || []).map(t => t.col)])
    if (!keys.includes(k)) masalah.push(`kolom ${k} tidak ada`)
  if (!LKPT_UNITS.some(u => u.key === LKPT_PIC[id]?.unit)) masalah.push('tanpa unit')
  if (!GDRIVE.targets[id] && !GDRIVE.lkptBaru[id]) masalah.push('tanpa folder Drive')
  for (const b of butir.split(', ')) if (!INS.some(i => i.kode === b)) masalah.push(`butir ${b} tidak ada`)
  if (masalah.length) cek(`struktur ${id}`, false, masalah)
}
cek('arsip menunjuk tabel aktif', Object.values(LKPT_ARSIP).every(a => LKPT_GRID[a.ke]))
cek('nomor kolom terakhir L23 = (11)', nomorKolom(LKPT_GRID.L23)!.cols.at(-1) === '(11)', nomorKolom(LKPT_GRID.L23))
cek('nomor kolom L09 (1)..(9)', nomorKolom(LKPT_GRID.L09)!.label === '(1)' && nomorKolom(LKPT_GRID.L09)!.cols.at(-1) === '(9)', nomorKolom(LKPT_GRID.L09))
cek('nomor kolom L17', nomorKolom(LKPT_GRID.L17)!.cols.join() === '(3),(4),(5),,,(6),(7)', nomorKolom(LKPT_GRID.L17))

// ---- hitungan
cek('ribuan', parseAngka('2.500') === 2500 && parseAngka('1.234,5') === 1234.5 && parseAngka('NA1 = 12') === 12 && parseAngka('33.333', false) === 33.333 && parseAngka('0.125') === 0.125)
const h = (id: string, cells: Record<string, Record<string, string>>, rows: Record<string, string>[], k: string) => hitungPenutup(LKPT_GRID[id], { cells, rows }, k)
cek('L01 jumlah per jenjang', h('L01', { unggul: { s1: '2', jumlah: '2' }, baik: { s1: '5', jumlah: '5' } }, [], 's1') === '7')
cek('L07 total Guru Besar', h('L07', {}, [{ gb: '1' }, { gb: '2' }], 'gb') === '3')
cek('L16 menghitung tanda √', h('L16', {}, [{ nas: '√' }, { nas: 'v' }, { nas: '-' }, { nas: '2' }], 'nas') === '4')
cek('L16 kosong', h('L16', {}, [{}], 'nas') === '')
cek('L17 persentase responden', h('L17', { sarjana: { lulusan: '1.000', resp: '600' }, d3: { lulusan: '200', resp: '60' } }, [], 'resp') === '55%')
cek('L05 rata-rata', h('L05', {}, [{ pct: '10' }, { pct: '15,5%' }], 'pct') === '12,75')
cek('L19 total', h('L19', { nc_wil: { ts: '1' }, na2: { ts: '4' } }, [], 'ts') === '5')

// ---- isian format lama
const l19 = muatIsian('L19', LKPT_GRID.L19, { cells: { na2: { ts: '9' }, nc1: { ts: '3' }, nc2: { ts: '1' } } })
cek('L19 media massa nasional/internasional tidak tergeser', l19.cells.nc_nas?.ts === '3' && l19.cells.nc_intl?.ts === '1' && !l19.cells.nc_wil && l19.cells.na2.ts === '9', l19)
cek('L19 arsip utuh', l19.arsip?.cells.nc1.ts === '3')
cek('muat ulang tidak memindah dua kali', JSON.stringify(muatIsian('L19', LKPT_GRID.L19, l19)) === JSON.stringify(l19))
const l05 = muatIsian('L05', LKPT_GRID.L05, { rows: [{ nama: 'Hukum', lulusan: '50', aktif: '12', pct: '24' }] })
cek('L05 pindah nama & pemenuh, bukan persentase', JSON.stringify(l05.rows) === JSON.stringify([{ nama: 'Hukum', penuhi: '12' }]) && l05.arsip?.rows[0].pct === '24', l05)
const l17 = muatIsian('L17', LKPT_GRID.L17, { cells: { sarjana: { ts1: '4' } } })
cek('L17 waktu tunggu tidak masuk keterserapan', !Object.keys(l17.cells).length && l17.arsip?.cells.sarjana.ts1 === '4', l17)
cek('tabel tak berubah tetap', muatIsian('L02', LKPT_GRID.L02, { rows: [{ nama: 'x' }] }).rows[0].nama === 'x')

// ---- Excel bolak-balik seluruh tabel
for (const [id, , jud] of LKPT) {
  const g = LKPT_GRID[id]
  const isi = { cells: {} as Record<string, Record<string, string>>, rows: [] as Record<string, string>[], bidang: g.picker?.options[1] || '' }
  if (g.mode === 'fixed')
    (g.rows || []).forEach((r, i) => {
      isi.cells[r.key] = Object.fromEntries([...(r.isian ? [[LABEL_KEY, `Jenis ${i}`]] : []), ...g.columns.filter(c => !(r.disable || []).includes(c.key)).map((c, k) => [c.key, String(i * 100 + k + 1)])])
    })
  else isi.rows = [0, 1].map(i => Object.fromEntries(g.columns.map((c, k) => [c.key, `${i + 1}${k}`])))
  const blob = await buatTemplateLkpt(id, jud, g, isi)
  try {
    const b = await bacaTemplateLkpt(new File([blob], 'x.xlsx'), id, g)
    const urut = (o: unknown) => JSON.stringify(o, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__footer__').sort()) : v))
    if (urut(b.cells) !== urut(isi.cells) || urut(b.rows) !== urut(isi.rows) || b.bidang !== isi.bidang) cek(`Excel ${id}`, false, { b, isi })
  } catch (e) {
    cek(`Excel ${id}`, false, String(e))
  }
}
cek('Excel bolak-balik selesai', true)
// Template lama (format 2025) ditolak dengan pesan jelas; template lama L07 (kolom tetap) masih diterima.
const lama = async (id: string, spec: (typeof LKPT_GRID)[string], rows: Record<string, string>[]) =>
  new File([await buatTemplateLkpt(id, 'x', spec, { cells: {}, rows, bidang: '' })], 'x.xlsx')
const tolak = await bacaTemplateLkpt(await lama('L05', LKPT_ARSIP.L05.grid, [{ nama: 'a' }]), 'L05', LKPT_GRID.L05).then(() => '', e => String(e))
cek('template lama L05 ditolak', tolak.includes('format lama'), tolak)
const l07lama = { ...LKPT_GRID.L07, footer: { label: 'Jumlah', labelSpan: 4, cells: { jumlah: 'NDT =' }, calc: { jumlah: 'sum' as const } } }
const b07 = await bacaTemplateLkpt(await lama('L07', l07lama, [{ nama: 'a', gb: '1' }]), 'L07', LKPT_GRID.L07)
cek('template lama L07 diterima tanpa baris hantu', b07.rows.length === 1, b07.rows)

// ---- konteks AI
const db: AppDB = { n: 1, profil: {}, jadwal: {}, naskah: {}, isian: {}, lkpt: {
  L19: { status: 'Pengisian', cells: { nc1: { ts: '3' } }, rows: [] },
  L22: { status: 'Pengisian', cells: { hc: { ts: '8' } }, rows: [] },
  L28: { status: 'Pengisian', cells: {}, rows: [{ nama: 'Dosen A', sitasi: '7' }] },
  L05: { status: 'Pengisian', cells: {}, rows: [{ nama: 'Hukum', penuhi: '12' }], versi: '19/2026' },
} }
const ai18 = konteksAplikasi(db, '18C')
cek('AI: L19 lama dibaca sebagai nasional', ai18.includes('Tulisan di media massa nasional: TS=3'), ai18)
const ai19 = konteksAplikasi(db, '19')
cek('AI: butir 19 membaca II-2.D.1 dan arsip Tabel 22', ai19.includes('Dosen A') && ai19.includes('Hak Cipta: TS=8'), ai19)
cek('AI: L05 baru', konteksAplikasi(db, '10B').includes('telah memenuhi beban belajar diluar Prodi=12'))

console.log(gagal ? `\n${gagal} GAGAL` : '\nSEMUA LULUS')
process.exit(gagal ? 1 : 0)

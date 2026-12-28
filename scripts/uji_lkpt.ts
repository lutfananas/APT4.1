/**
 * Uji tabel LKPT format Panduan Lampiran 4b PerBAN-PT 19/2026: struktur data, hitungan otomatis,
 * pemindahan isian format lama, dan bolak-balik template Excel.
 * Jalankan: bun run scripts/uji_lkpt.ts
 */
import { INS, LKPT, LKPT_ARSIP, LKPT_GRID, LKPT_PIC, LKPT_UNITS } from '../src/lib/accreditation'
import { arahTren, hitungPenutup, hitungSel, LABEL_KEY, muatIsian, nomorKolom, parseAngka, periksaIsian, periksaManual, type IsiLain } from '../src/lib/lkpt-hitung'
import { hitungIndikator } from '../src/lib/lkpt-indikator'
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
  for (const c of g.columns) {
    const x = c.hitung
    if (!x) continue
    const bahan = x.jenis === 'jumlah' || x.jenis === 'turun' ? x.dari : x.jenis === 'ambil' ? [x.cocok] : [x.atas, x.bawah]
    if (bahan.some(k => !keys.includes(k))) masalah.push(`rumus ${c.key} menunjuk kolom yang tidak ada`)
    if (!g.rumus?.length) masalah.push(`rumus ${c.key} tanpa penjelasan`)
  }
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
cek('L05 rata-rata', h('L05', {}, [{ pct: '10' }, { pct: '15,5%' }], 'pct') === '12,75%')
cek('L19 total', h('L19', { nc_wil: { ts: '1' }, na2: { ts: '4' } }, [], 'ts') === '5')

// ---- kolom hitungan (nilai pembanding dihitung tangan)
const s1 = (id: string, b: Record<string, string>, k: string, lain: IsiLain = {}) => hitungSel(LKPT_GRID[id], b, k, lain)
cek('L01 jumlah baris', s1('L01', { s1: '5', s2: '2', d3: '1' }, 'jumlah') === '8')
cek('L01 kosong tetap kosong', s1('L01', {}, 'jumlah') === '')
cek('L02 rasio', s1('L02', { dt: '12', mhs: '1.000' }, 'rasio') === '1 : 83,33', s1('L02', { dt: '12', mhs: '1.000' }, 'rasio'))
cek('L02 pembagi 0', s1('L02', { dt: '0', mhs: '10' }, 'rasio') === '')
cek('L05 persentase', s1('L05', { syarat: '80', penuhi: '12' }, 'pct') === '15%')
const lain05: IsiLain = { L02: { rows: [{ nama: ' hukum', mhs: '250' }, { nama: 'Teknik', mhs: '1' }, { nama: 'TEKNIK', mhs: '2' }] } }
cek('L05 ambil mahasiswa aktif', s1('L05', { nama: 'Hukum' }, 'aktif_ts', lain05) === '250' && s1('L05', { nama: 'Teknik' }, 'aktif_ts', lain05) === '' && s1('L05', {}, 'aktif_ts', lain05) === '')
cek('L06 persentase', s1('L06', { dpr: '8', gb: '5' }, 'pct') === '62,5%')
// 100→80 (−20%), 80→60 (−25%): rata-rata penurunan 22,5%
cek('L08 penurunan', s1('L08', { ts2: '100', ts1: '80', ts: '60' }, 'pct') === '22,5%')
cek('L08 naik = minus', s1('L08', { ts2: '100', ts1: '110', ts: '121' }, 'pct') === '-10%')
cek('arah tren', ['7,99%', '-5,21%', '0%', '-0%', '', '-'].map(arahTren).join() === 'Turun,Naik,Tetap,Tetap,,')
cek('L08 tahun kosong/0', s1('L08', { ts2: '100', ts: '60' }, 'pct') === '' && s1('L08', { ts2: '0', ts1: '5', ts: '6' }, 'pct') === '' && s1('L08', { ts2: '10', ts1: '5', ts: '0' }, 'pct') === '75%')
// −10%, −10%, −10%, −10%
cek('L15 penurunan 5 tahun', s1('L15', { ts4: '10000', ts3: '9000', ts2: '8100', ts1: '7290', ts: '6561' }, 'pct') === '10%')
cek('L17 total & persentase', s1('L17', { lulusan: '200', a: '50', b: '10', c: '5' }, 'total') === '65' && s1('L17', { lulusan: '200', a: '50', b: '10', c: '5' }, 'pct') === '32,5%')
cek('L03 total otomatis', h('L03', {}, [{ dok: '2', mgt: '4' }, { dok: '1', mgt: '5' }], 'jumlah') === '12' && h('L03', {}, [{ dok: '2' }, { dok: '1' }], 'dok') === '3')

// ---- peringatan & isian manual lama
const isiR = (rows: Record<string, string>[], cells = {}) => ({ cells, rows, bidang: '' })
const m07 = periksaManual(LKPT_GRID.L07, isiR([{ gb: '1', lk: '2', jumlah: '9' }, { gb: '1', jumlah: '1' }, { jumlah: '7' }]))
cek('manual: beda ditandai, sama dibuang, tanpa rincian dipertahankan', m07.beda.length === 1 && m07.beda[0].lama === '9' && m07.beda[0].hasil === '3' && !m07.bersih.rows[0].jumlah && !m07.bersih.rows[1].jumlah && m07.bersih.rows[2].jumlah === '7', m07)
cek('manual tanpa rincian ikut total', h('L07', {}, [{ gb: '1', lk: '2' }, { jumlah: '7' }], 'jumlah') === '10')
const mBulat = (lama: string) => periksaManual(LKPT_GRID.L02, isiR([{ dt: '9', mhs: '300', rasio: lama }])).beda.length
cek('manual: pembulatan bukan perbedaan', mBulat('1:33.3') === 0 && mBulat('1 : 33,33') === 0 && mBulat('1:33.4') === 1 && mBulat('1:33') === 1)
const m03 = periksaManual(LKPT_GRID.L03, isiR([{ dok: '2', mgt: '3' }], { __footer__: { dok: '2', jumlah: '6' } }))
cek('manual: total bawah L03', m03.beda.length === 1 && m03.beda[0].lokasi === 'Total(6)' && !m03.bersih.cells.__footer__.dok, m03)
const p = (id: string, rows: Record<string, string>[], cells = {}) => periksaIsian(LKPT_GRID[id], isiR(rows, cells))
cek('peringatan: bukan angka', p('L07', [{ gb: 'dua' }]).length === 1 && p('L07', [{ gb: '-' }, { gb: '2' }]).length === 0)
cek('peringatan: tahun kosong', p('L08', [{ ts2: '5', ts: '4' }])[0]?.includes('tahun yang kosong') === true)
cek('peringatan: di atas 100%', p('L05', [{ syarat: '5', penuhi: '6' }]).length === 1)
cek('peringatan: penilaian 100%', p('L14', [], { etika: { sb: '50', b: '30', c: '10', kb: '5' }, ti: { sb: '33.333', b: '66,667' } }).length === 1)

// ---- indikator
const semua: IsiLain = {
  L01: { cells: { unggul: { s1: '2' }, a: { s1: '1' }, baik: { s1: '9' } } },
  L02: { rows: [{ nama: 'Hukum', dt: '10', mhs: '250' }, { nama: 'Teknik', dt: '10', mhs: '350' }] },
  L03: { rows: [{ dok: '3', mgt: '7' }, { dok: '1', mgt: '3' }] },
  L04: { rows: [{ dok: '1', mgt: '4' }] },
  L05: { rows: [{ syarat: '100', penuhi: '10' }, { syarat: '10', penuhi: '3' }] },
  L07: { rows: [{ gb: '1', lk: '2', lek: '7' }, { aa: '10' }] },
  L08: { rows: [{ ts2: '60', ts1: '50', ts: '40' }, { ts2: '40', ts1: '30', ts: '20' }] },
  L09: { cells: { ts3: { a_ts3: '200', lulus: '80' } } },
  L10: { cells: { ts2: { a_ts2: '50', lulus: '10' } } },
  L11: { cells: { ts6: { a_ts6: '100', lulus: '65' } } },
  L12: { cells: { ts4: { a_ts4: '40', lulus: '30' }, ts5: { a_ts5: '10', lulus: '5' } } },
  L15: { rows: [{ ts4: '100', ts3: '100', ts2: '100', ts1: '80', ts: '80' }] },
  L17: { cells: { sarjana: { lulusan: '300', resp: '180', a: '90' }, d3: { lulusan: '100', resp: '40', a: '10' } } },
  L19: { cells: { na1: { ts: '50' }, na2: { ts: '10' }, nb2: { ts2: '4' }, nc_nas: { ts1: '2' }, nc_wil: { ts: '9' } } },
  L20: { rows: [{ nama: 'Dosen A' }, { nama: 'dosen  a' }, { nama: 'Dosen B' }, {}] },
  L21: { cells: { paten: { ts: '1' }, hc: { ts1: '12' }, lain1: { ts: '5' } } },
}
const harap: Record<string, string> = {
  L01: '25%|ya', L02: '30|ya', L03: '28,57%|ya,1 dari 2 prodi|tidak', L04: '20%|ya', L05: '20%|ya', L07: '15%|ya',
  // total 100 → 80 → 60 = 22,5%
  L08: '22,5%|tidak', L09: '40%|ya', L10: '20%|tidak', L11: '65%|ya', L12: '75%|ya,50%|tidak', L15: '10%|ya,5%|ya',
  L17: '25%|ya,55%|ya', L19: '80%|tidak', L20: '10%|-,100%|ya', L21: '90%|-,100%|ya',
}
for (const [id, mau] of Object.entries(harap)) {
  const dapat = hitungIndikator(id, semua).map(x => `${x.nilai}|${x.ok === undefined ? '-' : x.ok ? 'ya' : 'tidak'}`).join()
  cek(`indikator ${id}`, dapat === mau, { dapat, mau })
}
cek('indikator: NDT berbeda diberi tahu', hitungIndikator('L19', semua)[0].ket!.includes('Periksa: Total(6)'))
const belum = hitungIndikator('L08', { L08: { rows: [{ ts2: '100', ts1: '80', ts: '60' }, { ts2: '40', ts: '50' }] } })[0]
cek('indikator ditahan bila baris belum lengkap', belum.nilai === '' && belum.ok === undefined && belum.ket!.startsWith('Belum dihitung'), belum)
cek('peringatan: bahan persentase kosong', p('L02', [{ dt: '5' }]).length === 1 && p('L02', [{ dt: '5', mhs: '9' }, {}]).length === 0, p('L02', [{ dt: '5' }]))
cek('indikator kosong aman', LKPT.every(([id]) => hitungIndikator(id, {}).every(x => x.nilai === '')))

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
    const urut = (o: unknown) => JSON.stringify(o, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__footer__' && !g.columns.some(c => c.key === k && c.hitung)).sort()) : v))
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
const aiHit = konteksAplikasi({ ...db, lkpt: { L08: { status: 'Pengisian', cells: {}, rows: [{ nama: 'Hukum', ts2: '100', ts1: '80', ts: '60' }] } } }, '12A')
cek('AI: hasil hitungan ikut terbaca', aiHit.includes('Persentase Penurunan=22,5% (turun)') && aiHit.includes('HASIL HITUNGAN RPL') && aiHit.includes('= 22,5% (turun); ambang'), aiHit)
cek('AI: L05 baru', konteksAplikasi(db, '10B').includes('telah memenuhi beban belajar diluar Prodi=12'))

console.log(gagal ? `\n${gagal} GAGAL` : '\nSEMUA LULUS')
process.exit(gagal ? 1 : 0)

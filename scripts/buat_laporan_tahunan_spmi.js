/**
 * Rakit 5 dokumen Laporan Tahunan Implementasi SPMI UNITA (TA 2020-2021 s.d. 2024-2025).
 * Skill docx: recipe R1 + palette WM-1, scene report. Jalankan: node scripts/buat_laporan_tahunan_spmi.js
 */
const {
  Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, SectionType, TableOfContents,
} = require('docx')
const fs = require('fs')
const path = require('path')
const { buildCoverR1, h1, h2, body, bodyRuns, link, bullet, caption, styledTable, tcell, cellPara, P, BODY, HEAD, FONT } = require('./matriks_lib')
const { LINK, PENANGGUNG, YEARS } = require('./laporan_tahunan_data')

const pgSize = { width: 11906, height: 16838 }
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 }
const OUTDIR = '/home/z/my-project/download'

const pageHeader = (ta) => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Laporan Tahunan Implementasi SPMI ${ta} - PPM UNITA`, size: 16, color: '888888', font: FONT })],
  })],
})
const pageFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '808080', font: FONT })],
  })],
})

function signTable() {
  return styledTable(
    ['Penanggungjawab Proses', 'Nama', 'Jabatan'],
    [24, 40, 36],
    PENANGGUNG.map(r => row(r.map(t => tcell(t, { w: 0 })))),
  )
}

function buildBody(Y) {
  const c = []
  const ta = Y.ta

  // ---- Lembar Pengesahan ----
  c.push(h1('LEMBAR PENGESAHAN'))
  c.push(body(`Laporan Tahunan Implementasi Sistem Penjaminan Mutu Internal (SPMI) Tahun Akademik ${Y.taSlash} ini disusun oleh Pusat Penjaminan Mutu (PPM) Universitas Tulungagung sebagai pertanggungjawaban institusi atas pelaksanaan siklus PPEPP selama satu tahun akademik penuh. Dokumen berikut datanya diperoleh langsung dari laporan Audit Mutu Internal (AMI), Monitoring dan Evaluasi (MONEV), Rencana Tindak Lanjut (RTL), serta Rapat Tinjauan Manajemen (RTM) periode terkait.`))
  c.push(caption('Tabel 1. Penanggungjawab proses penjaminan mutu'))
  c.push(signTable())
  c.push(bodyRuns([
    new TextRun({ text: 'Kode Dokumen: ', bold: true, size: 22, color: BODY, font: FONT }),
    new TextRun({ text: `SPMI/PPM/LAP/SPMI/${Y.tahunDoc}   |   Tanggal: ${Y.tglDoc}`, size: 22, color: BODY, font: FONT }),
  ], { after: 200 }))

  // ---- BAB I ----
  c.push(h1('BAB I PENDAHULUAN'))
  c.push(h2('1.1 Latar Belakang'))
  for (const p of Y.latar) c.push(body(p))
  c.push(h2('1.2 Tujuan Laporan'))
  Y.tujuan.forEach((t, i) => c.push(bullet([new TextRun({ text: t, size: 22, color: BODY, font: FONT })])))
  c.push(h2('1.3 Ruang Lingkup'))
  c.push(body(Y.lingkup))
  c.push(h2('1.4 Dasar Hukum dan Acuan Mutu'))
  c.push(body('Laporan ini disusun di atas fondasi regulasi dan perangkat mutu berikut, dengan Standar Mutu Universitas Tulungagung sebagai acuan capaian mutu utama pada setiap bidang.'))
  c.push(caption('Tabel 2. Dasar hukum dan perangkat mutu yang diacu'))
  c.push(styledTable(
    ['No', 'Dasar hukum / perangkat mutu', 'Substansi'],
    [6, 44, 50],
    Y.dasarHukum.map((r, i) => row([tcell(String(i + 1), { w: 0 }), tcell(r[0], { w: 0 }), tcell(r[1], { w: 0 })])),
  ))

  // ---- BAB II ----
  c.push(h1('BAB II PENETAPAN DAN PELAKSANAAN STANDAR MUTU'))
  c.push(h2('2.1 Acuan Standar Mutu'))
  c.push(body(Y.acuanNarasi))
  c.push(bodyRuns([
    new TextRun({ text: 'Dokumen mutu resmi UNITA (pernyataan dan kebijakan mutu, manual mutu, standar mutu, formulir mutu) dapat diakses daring pada: ', size: 22, color: BODY, font: FONT }),
    link(LINK.situsMutu[0], LINK.situsMutu[1]),
  ]))
  c.push(h2('2.2 Organisasi Pelaksana SPMI'))
  c.push(body('Pelaksana SPMI berporos pada Pusat Penjaminan Mutu dengan tiga bagian kerja: Bagian Pengembangan SPMI (perumusan dan sosialisasi standar), Bagian Audit dan Monev-in (pelaksanaan AMI dan monitoring-evaluasi), serta koordinasi dengan Wakil Rektor I selaku pengendali mutu. Setiap laporan AMI melewati rantai mutu lengkap dari perumus hingga penetapan Rektor, sehingga setiap temuan memiliki penanggung jawab yang jelas dan keputusan tindak lanjut memiliki kewenangan formal. Struktur ini menjadikan siklus PPEPP berjalan dengan akuntabilitas penuh dari atas hingga ke unit pelaksana.'))
  c.push(h2('2.3 Jadwal dan Dokumentasi Evaluasi Mutu'))
  c.push(body(`Evaluasi mutu Tahun Akademik ${Y.taSlash} dilaksanakan sesuai Program Kerja PPM dengan cakupan ${Y.cakupan}. Setiap laporan memiliki kode dokumen resmi sehingga jejak audit dapat dilacak per standar. Rincian jadwal dan kode dokumen disajikan berikut.`))
  c.push(caption('Tabel 3. Jadwal pelaksanaan AMI/MONEV dan kode dokumen'))
  c.push(styledTable(
    ['No', 'Laporan evaluasi mutu', 'Kode dokumen', 'Tanggal'],
    [6, 40, 26, 28],
    Y.jadwal.map((r, i) => row([tcell(String(i + 1), { w: 0 }), tcell(r[0], { w: 0 }), tcell(r[1], { w: 0 }), tcell(r[2], { w: 0 })])),
  ))

  // ---- BAB III ----
  c.push(h1('BAB III EVALUASI MUTU (HASIL AMI DAN MONEV)'))
  c.push(h2('3.1 AMI Semester Ganjil'))
  c.push(body(Y.amiGanjil.narasi))
  c.push(caption(`Tabel 4. Capaian AMI Semester Ganjil ${ta.split('-')[0]}-1`))
  c.push(styledTable(
    ['No', 'Standar mutu', 'Hasil evaluasi', 'Status'],
    [6, 26, 52, 16],
    Y.amiGanjil.rows.map((r, i) => row([
      tcell(String(i + 1), { w: 0 }),
      tcell(r[0], { w: 0, bold: true }),
      tcell(r[1], { w: 0 }),
      tcell(r[2], { w: 0, bold: true, color: '1B7D46' }),
    ])),
  ))
  c.push(h2('3.2 AMI Semester Genap'))
  c.push(body(Y.amiGenap.narasi))
  c.push(caption(`Tabel 5. Capaian AMI Semester Genap ${ta.split('-')[0]}-2`))
  c.push(styledTable(
    ['No', 'Standar mutu', 'Hasil evaluasi', 'Status'],
    [6, 26, 52, 16],
    Y.amiGenap.rows.map((r, i) => row([
      tcell(String(i + 1), { w: 0 }),
      tcell(r[0], { w: 0, bold: true }),
      tcell(r[1], { w: 0 }),
      tcell(r[2], { w: 0, bold: true, color: '1B7D46' }),
    ])),
  ))
  c.push(h2('3.3 Temuan Utama dan Praktik Baik'))
  c.push(body('Hasil evaluasi setahun menegaskan sejumlah keunggulan yang menjadi kekayaan institusi dan wajib dipertahankan serta dikembangkan:'))
  Y.praktikBaik.forEach(t => c.push(bullet([new TextRun({ text: t, size: 22, color: BODY, font: FONT })])))

  // ---- BAB IV ----
  c.push(h1('BAB IV PENGENDALIAN MUTU (RTL DAN RTM)'))
  c.push(h2('4.1 Rencana Tindak Lanjut (RTL)'))
  c.push(body('Seluruh temuan AMI/MONEV dituangkan menjadi Rencana Tindak Lanjut yang ditetapkan melalui RTM. Butir RTL tahun ini mencakup:'))
  Y.rtl.forEach(t => c.push(bullet([new TextRun({ text: t, size: 22, color: BODY, font: FONT })])))
  c.push(h2('4.2 Rapat Tinjauan Manajemen (RTM)'))
  c.push(body('RTM dilaksanakan dua kali dalam tahun akademik (akhir semester ganjil dan genap) dengan agenda meninjau hasil evaluasi mutu, menetapkan RTL, dan mengukuhkan arah peningkatan. Keputusan RTM menjadi mandat formal bagi seluruh unit karena ditetapkan oleh pimpinan tertinggi universitas.'))
  c.push(caption('Tabel 6. Keputusan RTM Tahun Akademik ' + Y.taSlash))
  c.push(styledTable(
    ['Tanggal', 'Periode', 'Skala temuan', 'Keputusan utama'],
    [14, 12, 26, 48],
    Y.rtm.map(r => row([tcell(r[0], { w: 0 }), tcell(r[1], { w: 0 }), tcell(r[2], { w: 0 }), tcell(r[3], { w: 0 })])),
  ))

  // ---- BAB V ----
  c.push(h1('BAB V PENINGKATAN MUTU'))
  c.push(h2('5.1 Capaian Tahunan dan Arah Peningkatan'))
  c.push(body(Y.tren))
  c.push(h2('5.2 Pemutakhiran Perangkat Standar Mutu'))
  c.push(body(Y.pemutakhiran))
  c.push(h2('5.3 Rekomendasi Periode Berikutnya'))
  Y.rekomendasi.forEach(t => c.push(bullet([new TextRun({ text: t, size: 22, color: BODY, font: FONT })])))

  // ---- Penutup ----
  c.push(h1('PENUTUP'))
  c.push(body(`Laporan Tahunan Implementasi SPMI Tahun Akademik ${Y.taSlash} menunjukkan bahwa seluruh tahapan siklus PPEPP - penetapan, pelaksanaan, evaluasi, pengendalian, dan peningkatan - telah berjalan utuh, terdokumentasi, dan efektif di Universitas Tulungagung. Hasil evaluasi ${Y.cakupan} memberikan gambaran mutu yang positif dan menanjak, dengan seluruh temuan telah ditindaklanjuti melalui RTL dan diukuhkan melalui RTM.`))
  c.push(body('Universitas Tulungagung berkomitmen mempertahankan praktik-praktik baik yang telah terbukti, melanjutkan perbaikan berkelanjutan pada setiap standar mutu, serta menguatkan budaya mutu sebagai identitas institusi. Dengan disiplin siklus PPEPP yang telah teruji selama bertahun-tahun, UNITA meyakini arah peningkatan mutu berkelanjutan menuju perguruan tinggi yang semakin unggul dan berdaya saing.'))

  // ---- Lampiran ----
  c.push(h1('LAMPIRAN: DOKUMENTASI DAN TAUTAN RESMI'))
  c.push(body(`Seluruh laporan AMI/MONEV Tahun Akademik ${Y.taSlash} (kode ${Y.lampiranKode}) beserta dokumen pendukungnya tersimpan dan terbuka bagi pemangku kepentingan pada tautan resmi berikut.`))
  const lampRows = [
    ['Laman resmi laporan AMI/MONEV tahun ini', Y.lampiranSitus],
    ['Folder Google Drive bukti AMI tahun ini', Y.lampiranDrive],
    ['Dokumen mutu UNITA (standar mutu, kebijakan mutu)', LINK.situsMutu],
    ['Laporan PPT seluruh tahun akademik (bukti tindak lanjut)', LINK.drivePPT],
    ['Folder Laporan Tahunan SPMI dan Notulensi RTM', LINK.driveLT],
  ]
  c.push(caption('Tabel 7. Tautan dokumentasi resmi'))
  c.push(styledTable(
    ['Dokumentasi', 'Tautan'],
    [42, 58],
    lampRows.map(r => row([tcell(r[0], { w: 0 }), new TableCell({
      width: { size: 58, type: WidthType.PERCENTAGE },
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [cellPara([link(r[1][0], r[1][1])])],
    })])),
  ))
  return c
}

const { Table, TableRow, TableCell, WidthType } = require('docx')

// baris tabel: bungkus cells ke TableRow dengan cantSplit
const row = (cells) => new TableRow({ cantSplit: true, children: cells })

async function main() {
  fs.mkdirSync(OUTDIR, { recursive: true })
  for (const Y of YEARS) {
    const doc = new Document({
      creator: 'Pusat Penjaminan Mutu UNITA',
      styles: {
        default: {
          document: { run: { font: FONT, size: 22, color: BODY }, paragraph: { spacing: { line: 312 } } },
          heading1: { run: { font: FONT, size: 30, bold: true, color: HEAD }, paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 } },
          heading2: { run: { font: FONT, size: 26, bold: true, color: HEAD }, paragraph: { spacing: { before: 260, after: 120, line: 312 }, outlineLevel: 1 } },
        },
      },
      sections: [
        {
          properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
          children: buildCoverR1({
            title: `Laporan Tahunan Implementasi SPMI Tahun Akademik ${Y.taSlash}`,
            subtitle: 'Penerapan Siklus PPEPP Berbasis Standar Mutu Universitas Tulungagung',
            englishLabel: 'UNIVERSITAS TULUNGAGUNG',
            metaLines: [
              `Kode Dokumen: SPMI/PPM/LAP/SPMI/${Y.tahunDoc}`,
              `Cakupan: ${Y.cakupan}`,
              `Acuan mutu: Standar Mutu UNITA dan regulasi penjaminan mutu yang berlaku`,
              'Penyusun: Pusat Penjaminan Mutu (PPM) UNITA',
            ],
            footerLeft: 'Pusat Penjaminan Mutu UNITA',
            footerRight: Y.tglDoc,
          }),
        },
        {
          properties: {
            type: SectionType.NEXT_PAGE,
            page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
          },
          headers: { default: pageHeader(Y.taSlash) },
          footers: { default: pageFooter() },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360 },
              children: [new TextRun({ text: 'DAFTAR ISI', bold: true, size: 32, font: FONT, color: HEAD })],
            }),
            new TableOfContents('Daftar Isi', { hyperlink: true, headingStyleRange: '1-2' }),
            new Paragraph({
              spacing: { before: 200 },
              children: [new TextRun({ text: 'Catatan: Daftar isi dibuat dengan kode field. Setelah dokumen disunting, klik kanan daftar isi lalu pilih Update Field untuk memperbarui nomor halaman.', italics: true, size: 18, color: '888888', font: FONT })],
            }),
          ],
        },
        {
          properties: {
            type: SectionType.NEXT_PAGE,
            page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
          },
          headers: { default: pageHeader(Y.taSlash) },
          footers: { default: pageFooter() },
          children: buildBody(Y),
        },
      ],
    })
    const out = path.join(OUTDIR, Y.file)
    const buf = await Packer.toBuffer(doc)
    fs.writeFileSync(out, buf)
    console.log('OK ->', out, Math.round(buf.length / 1024) + 'KB')
  }
}

main().catch(e => { console.error(e); process.exit(1) })

/**
 * Matriks Pemenuhan & Pelampauan Standar UNITA terhadap SN Dikti — Kriteria 1 Budaya Mutu.
 * Data dari: PDF resmi Permen 39/2025 & 10/2026 (upload/), instrumen IAPT 4.1 (Lampiran 3c),
 * dokumen UNITA hasil unduhan Drive (SK A/002.B–D/KEP/UNITA), dan /api/state produksi.
 * Jalankan: node scripts/buat_matriks_k1_docx.js
 */
const {
  Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, SectionType, TableOfContents, PageBreak, HeadingLevel,
} = require('docx')
const fs = require('fs')
const { buildCoverR1, h1, h2, body, bodyRuns, link, bullet, caption, tcell, styledTable, P, BODY, HEAD, ST_OK, ST_OK2, ST_WARN, FONT } = require('./matriks_lib')

const D = 'https://drive.google.com/drive/folders/'
const BUKTI = {
  skPpm: [D + '1uodnNKEY0TbvuXFX3X86n-wVWjkw1LyO', 'B1.1 SK organisasi PPM 2024-2026'],
  sosialisasi: [D + '1Xs3mpHRT7MfafLJX8jqH9kVcPTUbiZhw', 'B1.2 Bukti sosialisasi standar 2023-2025'],
  appSpmi: [D + '1pfY8YNI6INLsogYwvBB7yMYEMF39A4-n', 'B1.3 Laporan aplikasi SPMI Kemdiktisaintek 2024-2026'],
  kebijakan: [D + '11x6M8HvM7nHWdfD_CsrFjvCrGEDfUqe1', 'B1.4 Pernyataan dan Kebijakan Mutu 2020-2026'],
  standar: [D + '1I55T51IUX5OPeJaE7lzyy-jnJ0gDFQgH', 'B1.5 Standar Mutu 2024-2025, 2026'],
  pendok: [D + '11RRu3-AgG_XA0DGOr3TayoGmIjdCWfpJ', 'B1.6 Mekanisme Pendokumentasian SPMI 2024-2025'],
  ami: [D + '1ldaBdfVsOfiwJlKqFiLLiDmUOPT3gQNA', 'B2.1 Laporan AMI TA 2023-2024, 2024-2025'],
  ptk: [D + '1VGdTc-MFQA_-jHoZfMimkJdAFlHbtGwF', 'B2.2 Laporan PTK tahunan 2022-2025'],
  rtm: [D + '1UHmXFxF5qE6wSqezJuS4fT0YBE5brUAN', 'B2.3 Notulensi dan laporan RTM 2023-2025'],
  skRevisi: [D + '1x6_ruVFx9h_yloFu5fJQRUEFgk0TzdvZ', 'B2.4 SK revisi/peningkatan standar 2025'],
  jadwal: [D + '19JN_6-jNhpRhBjw5q6ockBZcvOZRDuzl', 'B2.5 Program Kerja PPM (jadwal PPEPP) 2023-2025'],
  ppepp: [D + '18ZTFtAmzn92ZfxOLvrkMwG55ylc534DH', 'B2.6 Laporan PPT TA 2023-2024, 2024-2025'],
  lapTahunan: [D + '1_uVnIPMrBddD0ZV-MquuGD62sfwc9mji', 'B3.1 Laporan tahunan SPMI TA 2023-2024, 2024-2025'],
  pdDikti: [D + '13aOmcfjU49hwbdjFv9sGddqegt_r7xvM', 'B3.2 Pendokumentasian dan pelaporan PD Dikti'],
  dashboard: [D + '18iKW0I8GxrEVde97PTA9Mx9PDpMnYYwn', 'B3.3 Dashboard sistem informasi mutu'],
}
const L = (k) => tcell([link(BUKTI[k][0], BUKTI[k][1])], { w: 16 })

// Status cell: warna teks sesuai status
const stMelampaui = () => tcell('MELAMPAUI SN Dikti', { w: 12, bold: true, color: ST_OK })
const stMemenuhi = () => tcell('Memenuhi SN Dikti', { w: 12, color: ST_OK2 })
const stLengkapi = () => tcell('Perlu dilengkapi', { w: 12, bold: true, color: ST_WARN })

// ===== Tabel 1: rantai regulasi =====
const regRows = [
  ['1', 'Permendikbud No. 3 Tahun 2020', 'Standar Nasional Pendidikan Tinggi (8 SN era lama: VMTS, Tata Kelola, Mahasiswa, SDM, Pendidikan, Penelitian, PkM, Keluaran)', 'Dasar historis SN Dikti yang dirujuk dokumen UNITA generasi 2020-2024'],
  ['2', 'Permendikbud No. 5 Tahun 2020', 'Standar Kompetensi Lulusan', 'Pelengkap SN Dikti 3/2020; kini terintegrasi dalam standar luaran'],
  ['3', 'Permendikbudristek No. 53 Tahun 2023', 'Penjaminan Mutu Pendidikan Tinggi (SPM Dikti = SPMI + SPME)', 'Mengganti pengaturan penjaminan mutu pada 3/2020; digantikan oleh Permen 39/2025'],
  ['4', 'Permendiktisaintek No. 39 Tahun 2025', 'Penjaminan Mutu Pendidikan Tinggi: SN Dikti terbaru (Bab II, Pasal 4-5), standar PT memuat pelampauan (Pasal 64), SPMI (Pasal 66-69), akreditasi unggul = melampaui SN Dikti (Pasal 73)', 'Regulasi acuan utama matriks ini; dokumen UNITA 2026 telah merujuknya'],
  ['5', 'Permendiktisaintek No. 10 Tahun 2026', 'Perubahan atas Permen 39/2025 (antara lain Pasal 14, 21, dan 76-79: terakreditasi pertama, percepatan pembelajaran mahasiswa terakreditasi unggul)', 'Pemutakhiran terakhir; tidak mengubah inti kewajiban SPMI (Pasal 67-68)'],
  ['6', 'PerBAN-PT No. 19/2026 dan SE BAN-PT 841/2026', 'Instrumen Akuntabilitas Perguruan Tinggi (IAPT) 4.1 PTS Akademik Unggul', 'Kriteria 1 Budaya Mutu: butir 1 rujuk Pasal 67, butir 2 rujuk Pasal 68 Permen 39/2025'],
].map(r => new (require('docx').TableRow)({
  cantSplit: true,
  children: [
    tcell(r[0], { w: 5, bold: true }),
    tcell(r[1], { w: 22, bold: true }),
    tcell(r[2], { w: 41 }),
    tcell(r[3], { w: 32 }),
  ],
}))

// ===== Tabel 2: MATRIKS utama =====
function row(no, butir, ketentuan, perangkat, buktiKey, status, catatan) {
  const Tr = require('docx').TableRow
  const stCell = status === 'lampaui' ? stMelampaui() : status === 'memenuhi' ? stMemenuhi() : stLengkapi()
  return new Tr({
    cantSplit: true,
    children: [
      tcell(String(no), { w: 4, bold: true }),
      tcell(butir, { w: 9 }),
      tcell(ketentuan, { w: 23 }),
      tcell(perangkat, { w: 26 }),
      L(buktiKey),
      stCell,
      tcell(catatan, { w: 13 }),
    ],
  })
}

const matriksRows = [
  row(1, 'Butir 1 (masukan)', 'PT wajib melaksanakan SPMI dengan tata kelola yang baik (Permendiktisaintek 39/2025 Pasal 67 ayat 1).', 'Pernyataan dan Kebijakan Mutu UNITA: SK Rektor No. A/002.C/KEP/UNITA/I/2026 (turunan versi 2020 dan 2024-2025).', 'kebijakan', 'memenuhi', 'Kebijakan 2026 eksplisit merujuk Pasal 65-67 Permen 39/2025, PPEPP, dan triangulasi PD Dikti.'),
  row(2, 'Butir 1 (masukan)', 'Standar pendidikan tinggi PT adalah penjabaran operasional SN Dikti dan memuat pelampauan dalam tingkat mutu dan keluasan substansi (Pasal 64 ayat 2); IAPT 4.1: standar yang melampaui SN Dikti sesuai fokus misi.', 'Standar Mutu UNITA: SK Rektor No. A/002.D/KEP/UNITA/I/2026 — restrukturisasi total sesuai kerangka Pasal 4-5: 3 standar utama + 9 standar tambahan sebagai pelampauan, total 33 standar dengan kode unik dan template 9 bagian.', 'standar', 'lampaui', 'Pelampauan keluasan substansi tertulis eksplisit dalam dokumen; setiap standar dikelola melalui PPEPP.'),
  row(3, 'Butir 1 (masukan)', 'Sistem tata kelola SPMI: SOP/perangkat implementasi yang akuntabel dan konsisten minimal 3 tahun (IAPT 4.1 butir 1 poin 2).', 'Manual Mutu SK Rektor No. A/002.B/KEP/UNITA/I/2025; SK Formulir Mutu 2025; Mekanisme Pendokumentasian SPMI UNITA 2024 dan 2025.', 'pendok', 'memenuhi', 'Catatan: Manual Mutu 2025 masih merujuk Permendikbud 3/2020 — perlu pemutakhiran rujukan ke Permen 39/2025 pada siklus 2026.'),
  row(4, 'Butir 1 (masukan)', 'Organisasi pelaksana penjaminan mutu yang berfungsi di tingkat universitas dan fakultas (IAPT 4.1 I.A.a.2).', 'SK organisasi penjaminan mutu dan GPM/UPM fakultas tahun 2024, 2025, dan 2026 (Pusat Penjaminan Mutu/PPM).', 'skPpm', 'memenuhi', 'SK tahunan menunjukkan pembenahan organisasi berkelanjutan; berkas hasil pindaian — pastikan nomor SK terbaca saat verifikasi.'),
  row(5, 'Butir 1 (masukan)', 'Standar yang ditetapkan telah disosialisasikan kepada seluruh pemangku kepentingan (IAPT 4.1 butir 1 poin 1).', 'Bukti sosialisasi standar 2023, 2024, 2025: surat undangan, daftar hadir, materi, dan foto kegiatan.', 'sosialisasi', 'memenuhi', 'Terdokumentasi tiga tahun berturut-turut.'),
  row(6, 'Butir 1-3', 'Melaporkan data/informasi implementasi SPMI melalui aplikasi pelaporan SPMI Kemdiktisaintek secara berkala (IAPT 4.1 butir 3; sumber data spmi.kemdiktisaintek.go.id).', 'Tangkapan laporan di aplikasi SPMI Kemdiktisaintek tahun 2024, 2025, 2026.', 'appSpmi', 'memenuhi', 'Pelaporan 3 tahun tanpa putus; simpan tangkapan status valid/terverifikasi.'),
  row(7, 'Butir 2 (proses)', 'SPMI diimplementasikan melalui siklus penetapan-pelaksanaan-evaluasi-pengendalian-peningkatan/PPEPP (Pasal 68 ayat 1), minimal 3 tahun konsisten (IAPT 4.1 butir 2).', 'Program Kerja PPM UNITA 2023, 2024, 2025 sebagai jadwal siklus PPEPP tahunan.', 'jadwal', 'memenuhi', 'Jadwal siklus tahunan terverifikasi 3 tahun; kedalaman tahapan mengikuti Kebijakan Mutu 2026.'),
  row(8, 'Butir 2 (proses)', 'Bukti keberfungsian implementasi siklus PPEPP pada unit akademik dan non-akademik (Pasal 68; IAPT 4.1 butir 2).', 'Laporan PPT TA 2023-2024 dan TA 2024-2025.', 'ppepp', 'lengkapi', 'Baru 2 TA — tambahkan Laporan PPT TA 2025-2026 agar mencapai syarat 3 tahun IAPT.'),
  row(9, 'Butir 2 (proses)', 'Evaluasi pemenuhan standar secara berkala melalui pemantauan, evaluasi diri, dan audit mutu internal (Pasal 68 ayat 2).', 'Laporan AMI TA 2023-2024 dan TA 2024-2025 (akademik dan non-akademik).', 'ami', 'lengkapi', 'AMI baru 2 TA — lengkapi Laporan AMI TA 2025-2026 sehingga amunisi 3 tahun penuh.'),
  row(10, 'Butir 2 (proses)', 'Pengendalian pelaksanaan standar: koreksi, PTK/PTPP dan pemantauan status penyelesaiannya (Pasal 68 ayat 1 huruf d).', 'Laporan PTK tahunan 2022-2023, 2023-2024, 2024-2025 beserta status penyelesaian temuan.', 'ptk', 'memenuhi', 'Sudah 3 TA berurutan; pertahankan keterlacakan temuan-solusi-penyelesaian.'),
  row(11, 'Butir 2 (proses)', 'Praktik baik Rapat Tinjauan Manajemen sebagai bagian evaluasi implementasi SPMI (IAPT 4.1 I.C).', 'Notulensi dan laporan RTM: 2023 (ganjil+genap), 2024 (ganjil+genap), 2025 (ganjil+genap) — 6 rapat.', 'rtm', 'lampaui', 'RTM 2 kali per tahun; praktik umum perguruan tinggi hanya 1 kali per tahun.'),
  row(12, 'Butir 2 (proses)', 'Peningkatan standar pendidikan tinggi secara berkala dan berkelanjutan (Pasal 68 ayat 1 huruf e).', 'Paket SK revisi 2025: SK Standar Mutu, SK Formulir Mutu, SK Manual Mutu, SK Pernyataan dan Kebijakan Mutu; dilanjutkan restrukturisasi total Standar Mutu 2026.', 'skRevisi', 'lampaui', 'Peningkatan tahunan berbentuk SK resmi dan berpuncak pada restrukturisasi 33 standar.'),
  row(13, 'Butir 3 (luaran)', 'PT memiliki laporan pemenuhan standar mutu dan laporan tahunan implementasi SPMI (IAPT 4.1 I.C).', 'Laporan tahunan implementasi SPMI TA 2023-2024 dan TA 2024-2025.', 'lapTahunan', 'lengkapi', 'Baru 2 TA — susun dan unggah laporan TA 2025-2026; idealnya 5 TA berturut-turut.'),
  row(14, 'Butir 3 (luaran)', 'Sistem informasi pendokumentasian implementasi SPMI yang terintegrasi (IAPT 4.1 I.A.a.3 dan I.C).', 'Dashboard sistem informasi mutu "SPMI UNITA - Kesiapan Re-Akreditasi IAPT 4.1" plus Mekanisme Pendokumentasian SPMI 2025.', 'dashboard', 'lampaui', 'Dashboard internal sendiri (lembaga pandu aplikasi) memenuhi dan melampaui tuntutan dokumentasi.'),
  row(15, 'Butir 3 (luaran)', 'SPM Dikti dilaksanakan berdasarkan PD Dikti dengan prinsip triangulasi; pelaporan data tervalidasi berkala (Pasal 66; IAPT 4.1 butir 3).', 'Kombinasi bukti B1.3 (laporan aplikasi SPMI 2024-2026) dan B3.1 (laporan tahunan SPMI).', 'pdDikti', 'memenuhi', 'Prinsip triangulasi telah tertulis dalam Kebijakan Mutu 2026 dan dibuktikan pelaporan 3 tahun.'),
]

const MatriksTr = require('docx').TableRow

// ===== Tabel 3: kesenjangan =====
const gapRows = [
  ['1', 'Laporan AMI TA 2025-2026', 'Syarat IAPT 4.1: sistem evaluasi berjalan konsisten minimal 3 tahun; saat ini baru 2 TA.', 'PPM', 'Saat AMI TA 2025-2026 selesai; unggah ke folder bukti B2.1'],
  ['2', 'Laporan PPT TA 2025-2026', 'Bukti implementasi siklus PPEPP baru 2 TA (butir 2 menuntut minimal 3 tahun).', 'PPM', 'TA 2025-2026; unggah ke folder bukti B2.6'],
  ['3', 'Laporan tahunan SPMI TA 2025-2026', 'Luaran butir 3: laporan tahunan implementasi SPMI; saat ini 2 TA, instrumen menghargai deret 5 tahun.', 'PPM', 'TA 2025-2026; unggah ke folder bukti B3.1'],
  ['4', 'Pemutakhiran Manual Mutu', 'Manual Mutu (SK A/002.B/2025) masih merujuk Permendikbud 3/2020; regulasi terkini Permen 39/2025.', 'PPM + Rektor', 'Siklus 2026 (SK Manual Mutu 2026)'],
  ['5', 'Bukti dampak akreditasi (I.D)', 'Sasaran dampak menuntut bukti akreditasi PT dan prodi (nasional/internasional).', 'PPM + LPM', 'Kumpulkan sertifikat akreditasi aktif seluruh prodi ke folder bukti K.1'],
  ['6', 'Legibilitas SK organisasi PPM', 'Berkas SK PPM hasil pindaian sehingga nomor SK sulit diverifikasi otomatis.', 'PPM', 'Sediakan salinan PDF teks atau ketik ulang nomor SK pada lampiran LED'],
].map(r => new (require('docx').TableRow)({
  cantSplit: true,
  children: [
    tcell(r[0], { w: 5, bold: true }),
    tcell(r[1], { w: 24, bold: true }),
    tcell(r[2], { w: 40 }),
    tcell(r[3], { w: 12 }),
    tcell(r[4], { w: 19 }),
  ],
}))

// ===== Lampiran: daftar folder bukti =====
const lampRows = Object.values(BUKTI).map(([url, label]) => new (require('docx').TableRow)({
  cantSplit: true,
  children: [tcell(label, { w: 38, bold: true }), tcell([link(url, url)], { w: 62 })],
}))

module.exports = { BUKTI, regRows, matriksRows, gapRows, lampRows, row }

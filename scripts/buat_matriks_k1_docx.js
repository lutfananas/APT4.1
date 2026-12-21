/**
 * Rakit dokumen Matriks Pemenuhan & Pelampauan SN Dikti — Kriteria 1 UNITA.
 * Jalankan: node scripts/buat_matriks_k1_docx.js  → download/Matriks_Pelampauan_SN_Dikti_Kriteria1_UNITA.docx
 */
const {
  Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, SectionType, TableOfContents, PageBreak,
} = require('docx')
const fs = require('fs')
const { buildCoverR1, h1, h2, body, bodyRuns, link, bullet, caption, styledTable, P, BODY, HEAD, FONT } = require('./matriks_lib')
const { regRows, matriksRows, gapRows, lampRows, BUKTI } = require('./matriks_data')

const pgSize = { width: 11906, height: 16838 }
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 }

const pageHeader = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'Matriks Pemenuhan dan Pelampauan SN Dikti - Kriteria 1 Budaya Mutu - UNITA', size: 16, color: '888888', font: FONT })],
  })],
})
const pageFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '808080', font: FONT })],
  })],
})

// ================= BODY =================
const bodyChildren = []

// ---- Ringkasan Eksekutif ----
bodyChildren.push(h1('Ringkasan Eksekutif'))
bodyChildren.push(body('Dokumen ini mengerjakan Tabel Matriks Pemenuhan dan Pelampauan Standar Universitas Tulungagung (UNITA) terhadap Standar Nasional Pendidikan Tinggi (SN Dikti) untuk Kriteria 1 Budaya Mutu pada instrumen akreditasi institusi IAPT 4.1 (PerBAN-PT No. 19/2026). Seluruh ketentuan dipetakan ke regulasi terkini: Permendiktisaintek No. 39 Tahun 2025 tentang Penjaminan Mutu Pendidikan Tinggi sebagaimana telah diubah dengan Permendiktisaintek No. 10 Tahun 2026, dengan jejak historis Permendikbud No. 3 dan No. 5 Tahun 2020 serta Permendikbudristek No. 53 Tahun 2023.'))
bodyChildren.push(body('Matriks memuat 15 butir pemetaan yang mencakup tiga sasaran mutu Kriteria 1: masukan (perangkat SPMI), proses (siklus PPEPP), dan luaran (laporan implementasi SPMI serta pelaporan melalui aplikasi SPMI Kemdiktisaintek). Hasil penilaian: 8 butir berstatus memenuhi SN Dikti, 4 butir berstatus melampaui SN Dikti, dan 3 butir masih perlu dilengkapi. Klaim pelampauan dibangun dari bukti dokumen nyata, terutama SK Rektor No. A/002.D/KEP/UNITA/I/2026 tentang Standar Mutu yang merekstrukturisasi total perangkat mutu menjadi 33 standar (3 standar utama dan 9 standar tambahan sebagai pelampauan Pasal 64), serta notulensi RTM dua kali per tahun selama tiga tahun berurutan.'))
bodyChildren.push(body('Tiga tindak lanjut paling menentukan kesiapan akreditasi unggul: melengkapi Laporan AMI, Laporan PPT, dan Laporan tahunan SPMI untuk Tahun Akademik 2025-2026 agar deret bukti mencapai tiga tahun penuh sesuai syarat instrumen; memutakhirkan rujukan hukum Manual Mutu ke Permendiktisaintek 39/2025; dan menghimpun sertifikat akreditasi program studi untuk sasaran dampak.'))

// ---- Bab 1 ----
bodyChildren.push(h1('Bab 1 Dasar Hukum dan Rantai Regulasi SN Dikti'))
bodyChildren.push(body('Rujukan SN Dikti yang Anda sebutkan benar arahnya, tetapi perlu diluruskan satu hal penting yang terverifikasi langsung dari naskah resmi: Permendikbudristek No. 53 Tahun 2023 mengatur Penjaminan Mutu Pendidikan Tinggi (bukan SN Dikti), dan Permendiktisaintek No. 39 Tahun 2025 kemudian menggantikannya karena dinilai tidak lagi sesuai perkembangan kebutuhan hukum. Regulasi terbaru ini justru memuat SN Dikti secara utuh pada Bab II (Pasal 4 dan Pasal 5), sehingga hari ini satu rujukan utama menjadi cukup: Permendiktisaintek 39/2025 sebagaimana diubah Permendiktisaintek 10/2026.'))
bodyChildren.push(body('Dua pasal menjadi tulang punggung Kriteria 1. Pasal 64 ayat (2) menegaskan bahwa standar pendidikan tinggi yang ditetapkan perguruan tinggi memuat pelampauan terhadap SN Dikti dalam hal tingkat mutu dan keluasan substansi. Pasal 73 menetapkan bahasa status akreditasi: terakreditasi berarti memenuhi SN Dikti, sedangkan terakreditasi unggul berarti telah melampaui SN Dikti. Karena UNITA menargetkan status unggul, seluruh perangkat SPMI harus dibuktikan bukan sekadar memenuhi, melainkan melampaui. Selain itu, Pasal 67 mewajibkan SPMI dengan tata kelola yang baik dan Pasal 68 menetapkan siklus penetapan, pelaksanaan, evaluasi, pengendalian, dan peningkatan standar (PPEPP) — keduanya dipetakan langsung oleh instrumen IAPT 4.1 ke butir 1 dan butir 2 Kriteria 1.'))
bodyChildren.push(caption('Tabel 1: Rantai regulasi SN Dikti dan penjaminan mutu pendidikan tinggi'))
bodyChildren.push(styledTable(['No', 'Regulasi', 'Substansi', 'Relevansi bagi UNITA'], [5, 22, 41, 32], regRows))
bodyChildren.push(body('Ketika menyusun narasi LED, sebutkan rantai di atas secara berurutan sebagai dasar hukum, lalu gunakan istilah resmi yang kini berlaku: SPM Dikti (SPMI dan SPME), siklus PPEPP, aplikasi pelaporan SPMI Kemdiktisaintek, serta pelampauan SN Dikti. Konsistensi istilah dengan Pasal 1 Permen 39/2025 akan memudahkan asesor menelusuri kepatuhan UNITA terhadap regulasi terbaru.', { after: 200 }))

// ---- Bab 2 ----
bodyChildren.push(h1('Bab 2 Tabel Matriks Pemenuhan dan Pelampauan Standar UNITA terhadap SN Dikti (Kriteria 1)'))
bodyChildren.push(body('Matriks berikut menilai 15 butir: setiap baris memuat ketentuan SN Dikti beserta dasar pasalnya, perangkat dan dokumen UNITA yang menjawabnya (termasuk nomor SK yang terverifikasi dari naskah dokumen), folder bukti dukung di Google Drive resmi akreditasi UNITA, status pemenuhan, dan catatan. Status memenuhi berarti ketentuan telah dijawab dengan bukti yang lengkap dan berkelanjutan; status melampaui berarti ada unsur yang melebihi tuntutan minimum; status perlu dilengkapi berarti bukti belum memenuhi durasi tiga tahun yang disyaratkan instrumen.'))
bodyChildren.push(caption('Tabel 2: Matriks pemenuhan dan pelampauan standar UNITA terhadap SN Dikti - Kriteria 1 Budaya Mutu'))
bodyChildren.push(styledTable(
  ['No', 'Sasaran', 'Ketentuan SN Dikti dan dasar hukum', 'Perangkat dan dokumen UNITA', 'Bukti dukung (Drive resmi)', 'Status', 'Catatan'],
  [4, 9, 23, 26, 16, 12, 13],
  matriksRows,
))
bodyChildren.push(body('Legenda status: MELAMPAUI SN Dikti (hijau tua, empat butir) menandai keunggulan yang layak diceritakan menonjol dalam narasi LED; Memenuhi SN Dikti (hijau) menandakan kepatuhan penuh dengan bukti tiga tahun; Perlu dilengkapi (kuning) menandakan durasi bukti belum mencapai tiga tahun dan harus dituntaskan sebelum asesmen lapangan.', { after: 200 }))

// ---- Bab 3: draf narasi ----
bodyChildren.push(h1('Bab 3 Draf Narasi LED Kriteria 1 Budaya Mutu (Struktur Instrumen IAPT 4.1)'))
bodyChildren.push(body('Bab ini menyediakan draf narasi siap pakai mengikuti struktur pertanyaan instrumen (I.A.a.1 sampai I.D). Bagian berlabel LINK berupa tautan folder bukti resmi yang sudah terisi — pada dokumen LED final, tautan ini menggantikan contoh AKPOL pada draf yang Anda pegang.'))

bodyChildren.push(h2('3.1 Sasaran Mutu Masukan - I.A.a.1: Perangkat SPMI (kebijakan, pedoman siklus, standar, pendokumentasian)'))
bodyChildren.push(body('UNITA merancang, menjalankan, dan mengembangkan SPMI berbasis risiko melalui empat perangkat yang saling melengkapi. Pertama, pernyataan dan kebijakan mutu ditetapkan dengan SK Rektor No. A/002.C/KEP/UNITA/I/2026 yang secara eksplisit mengacu pada Permendiktisaintek No. 39 Tahun 2025: kerangka SPM Dikti (SPMI dan SPME), prinsip triangulasi data berbasis Pangkalan Data Pendidikan Tinggi (PD Dikti), dan siklus PPEPP sebagai motor peningkatan mutu. Kebijakan ini merupakan generasi ketiga (2020, 2024-2025, 2026) yang menunjukkan peninjauan berkala. Kedua, pedoman penerapan siklus PPEPP dioperasionalkan melalui Program Kerja PPM tahunan 2023-2025 yang menjadwalkan seluruh tahapan, dari penetapan standar hingga peningkatan standar. Ketiga, standar mutu ditetapkan dengan SK Rektor No. A/002.D/KEP/UNITA/I/2026: dokumen ini merekstrukturisasi total perangkat mutu mengikuti kerangka Pasal 4 dan Pasal 5 Permen 39/2025 menjadi tiga standar utama (Pendidikan, Penelitian, PkM) yang ditambah sembilan standar tambahan sebagai pelampauan SN Dikti sesuai Pasal 64, total 33 standar dengan kode dokumen unik dan template sembilan bagian yang seragam. Keempat, mekanisme pendokumentasian implementasi SPMI dituangkan dalam dokumen Mekanisme Pendokumentasian SPMI UNITA tahun 2024 dan 2025 yang mengatur alur input, verifikasi, dan penyimpanan bukti.'))
bodyChildren.push(body('Semua standar telah disosialisasikan kepada pemangku kepentingan selama tiga tahun berturut-turut, dibuktikan dengan surat undangan, daftar hadir, materi sosialisasi, dan dokumentasi foto tahun 2023 sampai 2025.'))
bodyChildren.push(bodyRuns([new TextRun({ text: 'Bukti: ', bold: true, size: 22, color: BODY, font: FONT }), link(BUKTI.kebijakan[0], BUKTI.kebijakan[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.standar[0], BUKTI.standar[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.jadwal[0], BUKTI.jadwal[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.pendok[0], BUKTI.pendok[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.sosialisasi[0], BUKTI.sosialisasi[1])], { after: 200 }))

bodyChildren.push(h2('3.2 Sasaran Mutu Masukan - I.A.a.2: Integrasi SPMI pada manajemen perguruan tinggi'))
bodyChildren.push(body('Organisasi pelaksana SPMI UNITA berporos pada Pusat Penjaminan Mutu (PPM) yang organisasi dan tugasnya ditetapkan Rektor melalui SK tahunan 2024, 2025, dan 2026, dikuatkan oleh keberfungsian GPM/UPM di tingkat fakultas. Pembaruan SK setiap tahun menunjukkan penataan organisasi yang dinamis mengikuti kebutuhan siklus mutu, bukan struktur statis. Integrasi SPMI pada manajemen perguruan tinggi terjadi karena luaran setiap tahapan PPEPP dibawa ke forum manajemen: hasil pemantauan dan evaluasi menjadi bahan Rapat Tinjauan Manajemen (RTM) yang notulensinya terdokumentasi enam kali dalam tiga tahun (2023-2025, semester ganjil dan genap), dan keputusan peningkatan standar dituangkan dalam SK Rektor. Dengan demikian, mutu bukan program sampingan Lembaga, melainkan bagian dari siklus pengambilan keputusan pimpinan tertinggi.'))
bodyChildren.push(bodyRuns([new TextRun({ text: 'Bukti: ', bold: true, size: 22, color: BODY, font: FONT }), link(BUKTI.skPpm[0], BUKTI.skPpm[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.rtm[0], BUKTI.rtm[1])], { after: 200 }))

bodyChildren.push(h2('3.3 Sasaran Mutu Masukan - I.A.a.3: Sistem pelaporan data dan informasi SPMI melalui PD Dikti'))
bodyChildren.push(body('UNITA memiliki sistem pelaporan berlapis. Di tingkat internal, mekanisme pendokumentasian SPMI mengatur pengumpulan bukti pada setiap unit dengan verifikasi PPM, dan dashboard sistem informasi mutu (SPMI UNITA - Kesiapan Re-Akreditasi IAPT 4.1) menyajikan status kelengkapan bukti per butir secara daring. Di tingkat nasional, UNITA melaporkan implementasi SPMI melalui aplikasi pelaporan SPMI Kemdiktisaintek (spmi.kemdiktisaintek.go.id) tiga tahun berturut-turut: 2024, 2025, dan 2026, sesuai prinsip triangulasi berbasis PD Dikti pada Pasal 66 Permen 39/2025. Ketersediaan tangkapan layar laporan setiap tahun memudahkan asesor memverifikasi kesesuaian data internal dengan data yang dilaporkan ke kementerian.'))
bodyChildren.push(bodyRuns([new TextRun({ text: 'Bukti: ', bold: true, size: 22, color: BODY, font: FONT }), link(BUKTI.appSpmi[0], BUKTI.appSpmi[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.dashboard[0], BUKTI.dashboard[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.pdDikti[0], BUKTI.pdDikti[1])], { after: 200 }))

bodyChildren.push(h2('3.4 Sasaran Mutu Proses - I.B: Implementasi siklus PPEPP yang konsisten dan efektif'))
bodyChildren.push(body('Siklus PPEPP berjalan konsisten di unit akademik dan non-akademik minimal tiga tahun. Tahap penetapan standar diwujudkan melalui penetapan dan pemutakhiran perangkat mutu (paket SK 2025: standar mutu, formulir mutu, manual mutu, dan pernyataan serta kebijakan mutu; dilanjutkan restrukturisasi total pada 2026). Tahap pelaksanaan didukung sosialisasi tahunan dan formulir mutu yang terisi di unit. Tahap evaluasi dilakukan melalui audit mutu internal (laporan AMI TA 2023-2024 dan 2024-2025) serta pemantauan berkelanjutan. Tahap pengendalian tampak pada laporan Pemantauan dan Pengendalian (PPT) per tahun akademik beserta daftar temuan dan tindak lanjut PTK/PTPP yang status penyelesaiannya dipantau tiga tahun berurutan (2022-2023, 2023-2024, 2024-2025). Tahap peningkatan berpuncak pada RTM: enam rapat tinjauan manajemen dalam tiga tahun — frekuensi dua kali setahun yang melampaui praktik umum perguruan tinggi — yang hasilnya dituangkan menjadi SK revisi dan peningkatan standar.'))
bodyChildren.push(bodyRuns([new TextRun({ text: 'Bukti: ', bold: true, size: 22, color: BODY, font: FONT }), link(BUKTI.ppepp[0], BUKTI.ppepp[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.ami[0], BUKTI.ami[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.ptk[0], BUKTI.ptk[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.skRevisi[0], BUKTI.skRevisi[1])], { after: 200 }))

bodyChildren.push(h2('3.5 Sasaran Mutu Luaran - I.C: Laporan pemenuhan standar mutu dan laporan tahunan'))
bodyChildren.push(body('Luaran implementasi SPMI UNITA berupa laporan tahunan implementasi SPMI untuk TA 2023-2024 dan TA 2024-2025, laporan AMI, laporan PTK, dan notulensi RTM yang seluruhnya tersimpan pada folder bukti resmi. Deret laporan tahunan perlu diperpanjang: instrumen IAPT 4.1 menghargai laporan tahunan beruntun (contoh praktik baik menampilkan lima tahun), sehingga laporan TA 2025-2026 yang sedang berjalan wajib diterbitkan dan diunggah agar tercapai minimal tiga tahun. Ketika deret tiga tahun penuh, gabungkan ringkasan tren temuan dan perbaikan antar tahun ke dalam satu narasi singkat pada LED untuk menunjukkan arah perbaikan berkelanjutan, bukan sekadar keberadaan dokumen.'))
bodyChildren.push(bodyRuns([new TextRun({ text: 'Bukti: ', bold: true, size: 22, color: BODY, font: FONT }), link(BUKTI.lapTahunan[0], BUKTI.lapTahunan[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.ami[0], BUKTI.ami[1]), new TextRun({ text: '  |  ', size: 22, color: BODY, font: FONT }), link(BUKTI.rtm[0], BUKTI.rtm[1])], { after: 200 }))

bodyChildren.push(h2('3.6 Sasaran Mutu Dampak - I.D: Pengakuan mutu melalui akreditasi'))
bodyChildren.push(body('Dampak implementasi SPMI dibuktikan dengan pengakuan mutu eksternal: status akreditasi institusi dan program studi. Untuk sasaran ini, himpun sertifikat akreditasi aktif seluruh program studi beserta persentase prodi berstatus terakreditasi unggul atau peringkat A (instrumen menetapkan ambang 15 persen untuk perguruan tinggi dengan 10-40 program studi). Folder bukti K.1 perlu dilengkapi subfolder khusus sertifikat agar asesor dapat mengecek tanggal kedaluwarsa dan peringkat setiap prodi dalam satu tempat. Narasi dampak paling kuat adalah menautkan kenaikan peringkat akreditasi prodi dengan siklus perbaikan yang terdokumentasi pada butir 1-3.'))
bodyChildren.push(bodyRuns([new TextRun({ text: 'Rencana bukti: ', bold: true, size: 22, color: BODY, font: FONT }), new TextRun({ text: 'subfolder baru pada folder bukti K.1 di Drive resmi (lihat Bab 4 butir 5).', size: 22, color: BODY, font: FONT })], { after: 200 }))

// ---- Bab 4 ----
bodyChildren.push(h1('Bab 4 Analisis Kesenjangan dan Rencana Tindak Lanjut'))
bodyChildren.push(body('Dari 15 butir matriks, 12 sudah memenuhi atau melampaui SN Dikti; tiga sisanya gagal bukan karena substansi, melainkan karena durasi bukti yang baru dua tahun akademik. Kesenjangan kecil lain bersifat administratif. Tabel berikut merangkum enam tindak lanjut dengan penanggung jawab dan batas waktu yang disarankan.'))
bodyChildren.push(caption('Tabel 3: Kesenjangan bukti Kriteria 1 dan rencana tindak lanjut'))
bodyChildren.push(styledTable(['No', 'Kesenjangan', 'Alasan penting', 'Penanggung jawab', 'Target waktu'], [5, 24, 40, 12, 19], gapRows))
bodyChildren.push(body('Prioritas tertinggi jatuh pada butir 1-3 tabel di atas karena ketiganya sekaligus menutup syarat tiga tahun instrumen: begitu Laporan AMI, Laporan PPT, dan Laporan tahunan SPMI TA 2025-2026 terbit, seluruh baris berstatus perlu dilengkapi otomatis naik menjadi memenuhi tanpa pekerjaan tambahan. Pemutakhiran Manual Mutu sebaiknya digabungkan dengan siklus peninjauan 2026 agar nomor SK tidak berlipat; sertakan catatan perubahan (berupa tabel pembanding pasal lama dan baru) sebagai bukti peningkatan standar.', { after: 200 }))

// ---- Lampiran ----
bodyChildren.push(h1('Lampiran: Daftar Folder Bukti Dukung Kriteria 1 (Drive Resmi UNITA)'))
bodyChildren.push(body('Seluruh bukti pada matriks tersimpan pada folder Google Drive akun resmi akreditasi UNITA berikut. Tautan dapat dibuka asesor tanpa login.'))
bodyChildren.push(caption('Tabel 4: Folder bukti dukung Kriteria 1 Budaya Mutu'))
bodyChildren.push(styledTable(['Folder bukti', 'Tautan'], [38, 62], lampRows))

// ================= ASSEMBLY =================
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
    { // Section 1: cover
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: 'Matriks Pemenuhan dan Pelampauan Standar UNITA terhadap SN Dikti',
        subtitle: 'Kriteria 1 Budaya Mutu - Instrumen IAPT 4.1 (PerBAN-PT No. 19/2026)',
        englishLabel: 'UNIVERSITAS TULUNGAGUNG',
        metaLines: [
          'Rujukan hukum: Permendiktisaintek No. 39/2025 jo. No. 10/2026',
          'Cakupan: Butir 1-3 Kriteria 1 (masukan, proses, luaran)',
          'Penyusun: Pusat Penjaminan Mutu (PPM) UNITA',
          'Periode bukti: TA 2022-2023 s.d. TA 2025-2026',
        ],
        footerLeft: 'Pusat Penjaminan Mutu UNITA',
        footerRight: 'Desember 2026',
      }),
    },
    { // Section 2: TOC (roman)
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: pageHeader() },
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
        // PageBreak tidak perlu: section 3 bertipe NEXT_PAGE sudah memulai halaman baru
      ],
    },
    { // Section 3: body (arabic, mulai 1)
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: bodyChildren,
    },
  ],
})

const OUT = '/home/z/my-project/download/Matriks_Pelampauan_SN_Dikti_Kriteria1_UNITA.docx'
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf)
  console.log('OK ->', OUT, Math.round(buf.length / 1024) + 'KB')
})

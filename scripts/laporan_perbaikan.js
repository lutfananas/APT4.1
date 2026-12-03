/**
 * Laporan Perbaikan dan Pembaruan Aplikasi Akreditasi UNITA (APT 4.1)
 * - Cover: Recipe R1 (Pure Paragraph Left) + palet WM-1 (Warm Teal, education)
 * - 3 seksi: Cover (tanpa nomor) -> Daftar Isi (Romawi) -> Isi (Arab mulai 1)
 * - Tabel pemetaan 35 bukti wajib dibaca langsung dari src/data/accreditation.json
 * Output: /home/z/my-project/download/Laporan_Perbaikan_Aplikasi_Akreditasi_UNITA.docx
 */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, SectionType, TableLayoutType,
  TableOfContents, PageBreak,
} = require("docx");
const fs = require("fs");

const OUT = "/home/z/my-project/download/Laporan_Perbaikan_Aplikasi_Akreditasi_UNITA.docx";
const DATA = JSON.parse(fs.readFileSync("/home/z/my-project/src/data/accreditation.json", "utf8"));

// ── Palet WM-1 (Warm Teal) dari design-system.md ──
const P = {
  bg: "F4F1E9", primary: "15857A", accent: "FF6A3B",
  cover: { titleColor: "15857A", subtitleColor: "606060", metaColor: "707070", footerColor: "A0A0A0" },
  table: { headerBg: "15857A", headerText: "FFFFFF", accentLine: "15857A", innerLine: "D5D0C8", surface: "F0EDE5" },
};

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

// ── calcTitleLayout / splitTitleLines / calcCoverSpacing (design-system.md, verbatim) ──
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([..."\uFF0C\u3002\u3001\uFF1B\uFF1A\uFF01\uFF1F", ..."-_\u2014\u2013\u00B7/", ..." \t", ..."()"]);
  const lines = [];
  let remaining = title;
  while (remaining.length > charsPerLine) {
    let breakAt = -1;
    for (let i = charsPerLine; i >= Math.floor(charsPerLine * 0.6); i--) {
      if (i < remaining.length && breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
    }
    if (breakAt === -1) {
      const limit = Math.min(remaining.length, Math.ceil(charsPerLine * 1.3));
      for (let i = charsPerLine + 1; i < limit; i++) {
        if (breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
      }
    }
    if (breakAt === -1) breakAt = charsPerLine;
    lines.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) lines.push(remaining);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += last;
  }
  return lines;
}
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const charWidth = (pt) => pt * 20;
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt));
  let titlePt = preferredPt;
  let lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) {
    lines = splitTitleLines(title, charsPerLine(minPt));
    titlePt = minPt;
  }
  return { titlePt, titleLines: lines };
}
function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0,
  } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

// ── Recipe R1 (design-system.md, verbatim) ──
function buildCoverR1(config) {
  const PP = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length,
    fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: PP.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: PP.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "),
        size: 18, color: PP.accent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40 })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: PP.cover.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: PP.cover.subtitleColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: PP.cover.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: PP.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: PP.cover.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: PP.cover.footerColor, font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: PP.bg }, borders: noBorders,
        children,
      })],
    })],
  })];
}

// ── Komponen isi ──
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: P.primary, font: { ascii: "Times New Roman", eastAsia: "SimHei" } })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: P.primary, font: { ascii: "Times New Roman", eastAsia: "SimHei" } })],
  });
}
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: 480 },
    spacing: { line: 312, after: opts.after !== undefined ? opts.after : 120 },
    children: [new TextRun({ text, size: 24, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } })],
  });
}
function tableTitle(text) {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 200, after: 100, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: "000000", font: { ascii: "Times New Roman", eastAsia: "SimSun" } })],
  });
}
function cell(text, { header = false, w, align = AlignmentType.LEFT, fill } = {}) {
  return new TableCell({
    width: w ? { size: w, type: WidthType.PERCENTAGE } : undefined,
    shading: header ? { type: ShadingType.CLEAR, fill: P.table.headerBg }
      : (fill ? { type: ShadingType.CLEAR, fill } : undefined),
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    children: [new Paragraph({
      alignment: align,
      spacing: { line: 312 },
      children: [new TextRun({
        text: String(text), bold: header, size: 20,
        color: header ? P.table.headerText : "000000",
        font: { ascii: "Times New Roman", eastAsia: "SimSun" },
      })],
    })],
  });
}
function dataTable(headers, rows, widths) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: P.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: P.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [
      new TableRow({
        tableHeader: true, cantSplit: true,
        children: headers.map((t, i) => cell(t, { header: true, w: widths[i] })),
      }),
      ...rows.map(r => new TableRow({
        cantSplit: true,
        children: r.map((t, i) => cell(t, { w: widths[i] })),
      })),
    ],
  });
}

// ── Tabel pemetaan 35 bukti wajib (dari BUKTI_PETA) ──
function buildPetaRows() {
  const rows = [];
  let no = 1;
  for (const [nama] of DATA.KR) {
    const sumber = DATA.BUKTI[nama] || [];
    for (const item of sumber) {
      const entri = (DATA.BUKTI_PETA || []).find(p => p.kriteria === nama && p.bukti === item);
      const butir = entri ? entri.butir.join(" & ") : "-";
      rows.push([String(no++), nama, item, butir]);
    }
  }
  return rows;
}

// ── Isi dokumen ──
const bodyChildren = [];

bodyChildren.push(h1("1. Ringkasan Eksekutif"));
bodyChildren.push(body("Dokumen ini merangkum seluruh perbaikan dan pembaruan yang telah diterapkan pada aplikasi kerja tim penyusun LED (Laporan Evaluasi Diri) UNITA berbasis kriteria IAPT 4.1, sekaligus menjadi catatan resmi atas sinkronisasi kode ke repositori GitHub dan rilis terbaru ke Cloudflare Pages. Aplikasi dapat diakses melalui https://aptunita.pages.dev dengan akun PIC per kriteria, dan seluruh kode sumber kini tersimpan utuh pada repositori github.com/lutfananas/APT4.1."));
bodyChildren.push(body("Dua perbaikan utama pada siklus ini bersifat fungsional dan langsung terasa oleh pengguna. Pertama, tombol Sisipkan kerangka jawaban pada modal editor narasi kini benar-benar menyisipkan teks ke permukaan editor yang terlihat, setelah sebelumnya sisipan masuk ke elemen pratinjau yang memakai class yang sama sehingga tidak tampak di jendela besar. Kedua, daftar Bukti wajib tingkat kriteria tidak lagi muncul berulang di setiap butir; seluruh 35 item kini dipetakan ke butir yang paling relevan, sehingga checklist tiap butir hanya menampilkan bukti yang benar-benar menjadi tanggung jawab butir tersebut."));
bodyChildren.push(body("Seluruh perubahan telah melalui pemeriksaan tipe (TypeScript), pembangunan statis, dan verifikasi pada situs produksi: judul checklist baru, data pemetaan, serta hilangnya pola kode penyebab bug terkonfirmasi pada berkas berkas yang dilayani produksi, dan API serta basis data terbukti hidup. Rilis produksi terakhir (99f9e691) berisi kode identik dengan repositori lokal ber-hash be02ebf yang juga telah di-push ke GitHub. Rekomendasi utama di akhir laporan menyangkut keamanan token, pilihan mekanisme deploy berkelanjutan, dan pembagian kerja pengisian bukti sesuai pemetaan."));

bodyChildren.push(h1("2. Latar Belakang dan Tujuan Perbaikan"));
bodyChildren.push(body("Aplikasi akreditasi UNITA digunakan sebagai satu pintu kerja tim penyusun LED: narasi per butir dengan kerangka jawaban gaya asesor, checklist bukti wajib, tabel-tabel LKPT sesuai Lampiran 4b PerBAN-PT 35/2025, naskah, jadwal, serta simulasi penilaian Unggul. Karena delapan PIC kriteria bekerja pada satu aplikasi yang sama, kejelasan tempat setiap bukti wajib harus dilengkapi menjadi penting; keraguan kecil tentang di mana suatu dokumen harus dicantumkan berpotensi membuat butir tertentu kekurangan bukti saat asesmen."));
bodyChildren.push(body("Dua keluhan pengguna menjadi pemicu siklus perbaikan ini. Keluhan pertama: pada jendela Edit narasi (mode besar), tombol Sisipkan kerangka jawaban tampak berjalan tanpa galat tetapi teks kerangka tidak muncul di editor; investigasi menunjukkan sisipan masuk ke pratinjau inline yang memakai class CSS yang sama dengan permukaan editor. Keluhan kedua: daftar Bukti wajib tingkat kriteria, misalnya daftar milik Budaya Mutu, muncul lagi utuh di setiap butir kriteria tersebut (butir 01 sampai 04), dan pola yang sama berulang pada kriteria lain, sehingga checklist terasa didobel dan mengaburkan tanggung jawab per butir."));
bodyChildren.push(body("Tujuan siklus ini adalah tiga hal: (1) menutup kedua keluhan tersebut dengan perbaikan yang terverifikasi, bukan sekadar menyembunyikan gejala; (2) menyatukan sumber kode pada repositori GitHub pengguna agar tidak ada versi yang tercecer; dan (3) memastikan situs produksi benar-benar melayani kode terbaru melalui verifikasi berbasis berkas, bukan berbasis asumsi. Batasan laporan ini: laporan mencakup perubahan aplikasi dan infrastruktur rilisnya, tidak mencakup penilaian substantif isi narasi LED maupun kelengkapan dokumen bukti milik UNITA."));

bodyChildren.push(h1("3. Perbaikan yang Dilakukan"));
bodyChildren.push(h2("3.1 Pemetaan Bukti Wajib Tingkat Kriteria ke Butir (BUKTI_PETA)"));
bodyChildren.push(body("Sebelumnya, komponen checklist pada setiap butir menerima seluruh daftar bukti wajib milik kriterianya, sehingga setiap butir menampilkan daftar yang identik. Kini tersedia struktur data BUKTI_PETA pada src/data/accreditation.json yang memetakan setiap satu dari 35 item bukti wajib ke kode butir tujuannya, dengan fungsi buktiUntukButir(kriteria, kode) yang menyaring daftar untuk satu butir. Judul kelompok checklist pun diganti menjadi Bukti wajib Kriteria ... yang dipetakan ke butir ini agar maksudnya eksplisit."));
bodyChildren.push(body("Aturan pemetaannya mengikuti permintaan tim: jangan sampai dobel antar butir, kecuali memang diminta. Enam dari 35 item memang mencakup dua butir sekaligus dan karena itu sengaja dipetakan ke keduanya, misalnya Rencana induk pengembangan penelitian dan pedoman penelitian yang sesuai dengan namanya mencakup butir 16A (Renstra dan peta jalan penelitian) sekaligus 16B (Pedoman penelitian). Skrip scripts/peta_bukti.py memverifikasi integritas pemetaan setiap kali dijalankan: setiap item daftar induk wajib terpetakan, semua kode butir wajib ada, dan tidak boleh ada item yang identik dengan saran bukti tingkat butir di tujuannya (menghindari chip ganda dengan nama sama)."));
bodyChildren.push(body("Sebagai contoh hasil di kriteria Budaya Mutu: Kebijakan SPMI serta Standar, kriteria, norma dan acuan mutu kini hanya muncul di butir 01; Pedoman penerapan siklus PPEPP dan bukti implementasinya hanya di butir 02; Laporan tahunan SPMI dan RTM di butir 03; dan Sertifikat akreditasi PT dan program studi di butir 04. Butir yang tidak memiliki bukti tingkat kriteria yang relevan kini bersih dari kelompok daftar tersebut, sehingga checklist tiap butir lebih pendek dan tepat sasaran."));
bodyChildren.push(h2("3.2 Perbaikan Tombol Sisip Kerangka pada Modal Editor"));
bodyChildren.push(body("Modal Edit narasi (mode besar) dirender melalui portal ke elemen body sehingga tidak terkurung animasi transform elemen induk, dan label kolom narasi diubah dari elemen label menjadi div agar penataan rapi. Perbaikan inti tombol sisip dilakukan dengan mengganti pencarian permukaan editor berbasis querySelector('.rte-surface') yang menangkap elemen pratinjau pertama (memakai class yang sama) dengan referensi React langsung ke permukaan editor jendela besar. Akibatnya, sisipan selalu berada di editor yang benar, dapat dilakukan bahkan tanpa menyentuh editor terlebih dahulu, dan teks yang sudah diketik pengguna tetap utuh."));
bodyChildren.push(body("Penyisipan kerangka juga ditata agar hasilnya rapi: setiap baris kerangka menjadi paragraf tersendiri dengan judul bagian tebal, butir-butir asli tetap berformat, dan literal <br> diubah menjadi baris baru. Fungsi insertHTML dipasang dengan posisi kursor eksplisit dan dilengkapi cadangan manipulasi DOM langsung, sehingga kerangka tidak pernah masuk sebagai teks mentah berisi kode HTML."));
bodyChildren.push(h2("3.3 Kerangka Jawaban 65 Butir dan Redesign UI"));
bodyChildren.push(body("Seluruh 65 butir LED kini dilengkapi kerangka jawaban yang diperdalam mengikuti pola delapan blok gaya asesor: posisi kini, kebijakan dan mekanisme, pelaksanaan TS-2/TS-1/TS, capaian terhadap deskriptor Unggul, siklus evaluasi-tindak lanjut-hasil PPEPP, integrasi, kendala dan perbaikan, serta simpulan kelayakan skor 1. Panjangnya sekitar 2.087 sampai 2.421 karakter per butir dengan penanda tempat pengisian [ISI:] tanpa fakta karangan, sehingga PIC tinggal mengisi data riil unitnya."));
bodyChildren.push(body("Antarmuka aplikasi diperbarui ke gaya elegan-minimalis dominan putih dengan aksen biru: kartu bersih, tab biru, halaman login putih, dan kartu syarat perlu Unggul yang modern. Editor narasi mode besar menyediakan toolbar format lengkap, penyisipan tautan dan gambar terkompresi, serta sanitasi HTML sebelum disimpan."));
bodyChildren.push(h1("4. Daftar Pemetaan 35 Bukti Wajib Tingkat Kriteria"));
bodyChildren.push(body("Tabel berikut adalah daftar induk hasil pemetaan yang dipakai aplikasi, diurutkan per kriteria sesuai struktur IAPT 4.1 pada aplikasi. Kolom Butir tujuan memuat kode butir tempat item tersebut kini tampil pada checklist; tanda & menandakan item yang sengaja dipetakan ke dua butir karena memang mencakup keduanya. Daftar ini dapat dipakai pembagian kerja PIC: satu baris, satu tempat unggah."));
bodyChildren.push(tableTitle("Tabel 1. Pemetaan bukti wajib tingkat kriteria ke butir tujuan"));
bodyChildren.push(dataTable(
  ["No", "Kriteria", "Bukti wajib", "Butir tujuan"],
  buildPetaRows(),
  [6, 18, 56, 20]
));
bodyChildren.push(body("Total 35 item pada enam kriteria: Budaya Mutu 7 item, Relevansi Pendidikan 7, Relevansi Penelitian 6, Relevansi PkM 5, Akuntabilitas 5, dan Diferensiasi Misi 5. Seluruh item terpetakan ke minimal satu butir; tidak ada item yang hilang dari daftar, dan tidak ada item yang diulang di lebih dari dua butir.", { after: 160 }));

bodyChildren.push(h1("5. Verifikasi dan Pengujian"));
bodyChildren.push(h2("5.1 Pemeriksaan Kode dan Hasil Bangun"));
bodyChildren.push(body("Sebelum rilis, perubahan melalui tiga lapis pemeriksaan. Pemeriksaan tipe TypeScript (tsc --noEmit) bersih untuk seluruh kode aplikasi; satu-satunya galat yang dilaporkan berasal dari berkas contoh pada direktori skills di luar kode aplikasi dan sudah ada sebelumnya. Pembangunan ekspor statis Next.js melalui scripts/build-static.sh menghasilkan direktori out/ lengkap dengan fungsi API yang dikembalikan ke src/app/api untuk runtime Cloudflare Pages. Terakhir, isi berkas hasil bangun diperiksa langsung: judul checklist baru ada pada chunk antarmuka, data BUKTI_PETA ada pada chunk data, dan pola querySelector('.rte-surface') yang menjadi akar bug sudah nol kemunculan."));
bodyChildren.push(h2("5.2 Verifikasi Situs Produksi"));
bodyChildren.push(body("Verifikasi dilakukan dua kali terhadap https://aptunita.pages.dev, yakni setelah rilis pemetaan pada 1 Desember 2026 dan setelah deploy ulang 3 Desember 2026. Semua pemeriksaan pada tabel berikut dilakukan dengan mengunduh berkas yang benar-benar dilayani produksi, bukan dari berkas lokal.", { after: 160 }));
bodyChildren.push(tableTitle("Tabel 2. Hasil verifikasi situs produksi (3 Desember 2026)"));
bodyChildren.push(dataTable(
  ["Pemeriksaan", "Hasil", "Status"],
  [
    ["Halaman utama aptunita.pages.dev", "HTTP 200", "Lolos"],
    ["Chunk antarmuka memuat judul pemetaan", "1 kemunculan", "Lolos"],
    ["Chunk data memuat BUKTI_PETA (contoh: Kebijakan SPMI)", "1 kemunculan", "Lolos"],
    ["Pola bug querySelector('.rte-surface') pada chunk editor", "0 kemunculan", "Lolos"],
    ["POST /api/auth/login (uji kredensial salah)", "HTTP 401, respons JSON", "Lolos"],
  ],
  [56, 24, 20]
));
bodyChildren.push(body("Respons 401 pada uji login menunjukkan Pages Functions dan koneksi basis data D1 hidup sebagaimana mestinya: permintaan sampai ke server, kredensial salah ditolak rapi, bukan galat 404 atau halaman kosong. Selain itu, harness uji peramban tanpa kepala (headless) untuk tombol Sisipkan kerangka tersimpan pada scripts/test-harness.html dan dipakai pada sesi perbaikan sebelumnya untuk memastikan sisipan terlihat di permukaan editor.", { after: 160 }));

bodyChildren.push(h1("6. Status Deployment dan Sinkronisasi GitHub"));
bodyChildren.push(h2("6.1 Riwayat Rilis Produksi"));
bodyChildren.push(body("Proyek Cloudflare Pages bernama aptunita melayani produksi dari upload langsung hasil build statis. Tiga rilis terakhir sebelum tanggal laporan ini beserta isinya dirangkum pada tabel berikut.", { after: 160 }));
bodyChildren.push(tableTitle("Tabel 3. Riwayat rilis produksi terbaru"));
bodyChildren.push(dataTable(
  ["Deployment", "Tanggal", "Isi utama"],
  [
    ["b34fcf3e", "1 Des 2026", "Editor narasi dirender via portal ke body; label kolom narasi dirapikan"],
    ["3805b21c", "1 Des 2026", "Tombol Sisip kerangka diperbaiki via referensi React langsung + arsip skrip uji"],
    ["1f3760c4", "1 Des 2026", "Checklist bukti wajib tingkat kriteria dipetakan per butir (BUKTI_PETA, 35 item)"],
    ["99f9e691", "3 Des 2026", "Deploy ulang pasca-sinkronisasi GitHub; kode identik rilis 1f3760c4, verifikasi penuh lolos"],
  ],
  [18, 16, 66]
));
bodyChildren.push(h2("6.2 Kondisi Repositori GitHub dan Sinkronisasi"));
bodyChildren.push(body("Repositori pengguna github.com/lutfananas/APT4.1 sebelumnya berhenti pada commit cc3001c (1 Desember 2026, pukul 00.10), sehingga lima commit berikutnya belum ada di GitHub: perbaikan portal editor, perbaikan referensi editor, arsip skrip bangun dan harness uji, pemetaan BUKTI_PETA, serta arsip skrip peta bukti. Perlu ditegaskan bahwa push ke GitHub tanggal 2 Desember tidak membuat deployment baru di proyek Cloudflare Pages ini (tidak ada integrasi Git yang tersambung), sehingga produksi selama itu tetap melayani kode terbaru dan tidak ada perbaikan yang hilang dari situs."));
bodyChildren.push(body("Sinkronisasi dilakukan dengan push cepat (fast-forward) dari cc3001c ke be02ebf pada cabang main, tanpa menimpa riwayat maupun perubahan apa pun. Commit be02ebf sekaligus menghentikan pengabaian direktori scripts pada .gitignore dan mengarsipkan scripts/peta_bukti.py, karena sebelumnya skrip yang tidak ter-commit hilang saat daur ulang lingkungan kerja. Dengan demikian, mulai saat ini repositori GitHub, kode lokal, dan situs produksi berada pada isi yang sama.", { after: 160 }));

bodyChildren.push(h1("7. Kesimpulan dan Rekomendasi Tindak Lanjut"));
bodyChildren.push(body("Kedua keluhan pengguna telah ditutup dan terverifikasi di produksi: tombol Sisipkan kerangka kini menyisipkan ke editor yang benar dengan format paragraf rapi, dan checklist bukti wajib tingkat kriteria tampil tepat satu kali di butir yang paling relevan dengan lima-enam item lintas butir yang memang disengaja. Tidak ada item bukti yang hilang; daftar induk 35 item tetap lengkap dan kini justru lebih mudah dipakai sebagai daftar pembagian tugas PIC per butir."));
bodyChildren.push(body("Rekomendasi pertama, keamanan: dua token akses yang pernah dituliskan di dalam percakapan (token Cloudflare dan token GitHub) sebaiknya segera dihapus dan dibuat ulang dari dasbor masing-masing layanan, karena teks yang pernah masuk percakapan bukan tempat penyimpanan rahasia yang layak. Rekomendasi kedua, alur rilis: pilih satu mekanisme sebagai sumber kebenaran, mengingat push GitHub saat ini tidak otomatis men-deploy; bila ingin deploy otomatis dari GitHub, sambungkan integrasi Git pada proyek Pages dengan perintah bangun bash scripts/build-static.sh dan direktori keluaran out/, atau lanjutkan alur upload dengan token dari lingkungan kerja ini."));
bodyChildren.push(body("Rekomendasi ketiga, operasional: gunakan Tabel 1 sebagai basis pembagian kerja pengumpulan bukti, dengan tenggat per kriteria yang disepakati PIC; beri hard refresh (Ctrl+Shift+R) saat pertama kali membuka aplikasi agar peramban mengambil berkas kode terbaru; dan lakukan ekspor berkala basis data D1 melalui wrangler sebagai cadangan isian. Ketiga rekomendasi ini tidak memerlukan perubahan kode dan dapat dijalankan langsung oleh tim."));

// ── Rakit dokumen: 3 seksi ──
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };
const footerOf = (markerColor) => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: markerColor, font: { ascii: "Times New Roman" } })],
  })],
});
const headerOf = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Laporan Perbaikan Aplikasi Akreditasi UNITA", size: 18, color: "808080", font: { ascii: "Times New Roman" } })],
  })],
});

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimSun" }, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimHei" }, size: 32, bold: true, color: P.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimHei" }, size: 28, bold: true, color: P.primary },
        paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 1 },
      },
    },
  },
  sections: [
    { // Seksi 1: Cover — margin 0, tanpa nomor halaman
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        palette: P,
        englishLabel: "APTUNITA - APT 4.1",
        title: "Laporan Perbaikan Aplikasi Akreditasi UNITA",
        subtitle: "Perbaikan editor narasi, pemetaan bukti wajib, dan sinkronisasi GitHub-Cloudflare",
        metaLines: [
          "Disusun untuk: Tim Penyusun LED UNITA",
          "Situs produksi: https://aptunita.pages.dev",
          "Repositori kode: github.com/lutfananas/APT4.1",
          "Tanggal: 3 Desember 2026",
        ],
        footerLeft: "Dokumen kerja internal tim LED",
        footerRight: "Desember 2026",
      }),
    },
    { // Seksi 2: Daftar Isi — Romawi
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      footers: { default: footerOf("807F80") },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "DAFTAR ISI", bold: true, size: 32, font: { eastAsia: "SimHei", ascii: "Times New Roman" } })],
        }),
        new TableOfContents("Daftar Isi", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Catatan: Daftar isi dibuat dengan kode field. Setelah dokumen diubah, klik kanan daftar isi lalu pilih Update Field untuk memperbarui nomor halaman.",
            italics: true, size: 18, color: "888888", font: { ascii: "Times New Roman" },
          })],
        }),
        // PageBreak tidak diperlukan: seksi isi berikutnya bertipe NEXT_PAGE (hindari halaman kosong)
      ],
    },
    { // Seksi 3: Isi — Arab mulai 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: headerOf() },
      footers: { default: footerOf("808080") },
      children: bodyChildren,
    },
  ],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(OUT, buf);
  console.log("OK: dokumen tersimpan,", Math.round(buf.length / 1024), "KB");
});

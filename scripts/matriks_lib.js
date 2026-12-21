/**
 * Matriks Pemenuhan & Pelampauan Standar UNITA terhadap SN Dikti — Kriteria 1 Budaya Mutu
 * Generator docx (docx-js) — skill docx: recipe R1 + palette WM-1, scene report (Profile A).
 * Jalankan: node scripts/buat_matriks_k1_docx.js
 */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, Header, Footer,
  PageNumber, NumberFormat, AlignmentType, HeadingLevel, WidthType, BorderStyle,
  ShadingType, TableLayoutType, SectionType, ExternalHyperlink, TableOfContents, PageBreak,
} = require('docx')
const fs = require('fs')

// ===== Palette WM-1 (Warm Teal — education) =====
const P = {
  bg: 'F4F1E9', primary: '15857A', accent: 'FF6A3B',
  titleColor: '15857A', subtitleColor: '606060', metaColor: '707070', footerColor: 'A0A0A0',
  table: { headerBg: '15857A', headerText: 'FFFFFF', innerLine: 'D5D0C8', surface: 'F0EDE5' },
}
const BODY = '000000' // report scene: pure black
const HEAD = '15857A'
const ST_OK = '1B7D46'      // Melampaui/Memenuhi baik
const ST_OK2 = '15857A'     // Memenuhi
const ST_WARN = 'B45309'    // Perlu dilengkapi
const LINKC = '1284BA'

const NB = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const noBorders = { top: NB, bottom: NB, left: NB, right: NB }
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB }

const FONT = { ascii: 'Times New Roman', eastAsia: 'Times New Roman' }
const HFONT = { ascii: 'Times New Roman', eastAsia: 'Times New Roman' }

// ===== Title layout (Latin-aware: char width ~ pt*11) =====
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title]
  const words = title.split(' ')
  const lines = []
  let cur = ''
  for (const w of words) {
    const cand = cur ? cur + ' ' + w : w
    if (cand.length > charsPerLine && cur) { lines.push(cur); cur = w } else cur = cand
  }
  if (cur) lines.push(cur)
  if (lines.length > 1 && lines[lines.length - 1].length <= 4) {
    const last = lines.pop()
    lines[lines.length - 1] += ' ' + last
  }
  return lines
}
function calcTitleLayout(title, maxWidthTwips, preferredPt = 36, minPt = 24) {
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / (pt * 11))
  let titlePt = preferredPt
  let lines
  while (titlePt >= minPt) {
    lines = splitTitleLines(title, charsPerLine(titlePt))
    if (lines.length <= 3) break
    titlePt -= 2
  }
  if (!lines || lines.length > 3) { lines = splitTitleLines(title, charsPerLine(minPt)); titlePt = minPt }
  return { titlePt, titleLines: lines }
}
function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 400, pageHeight = 16838 } = params
  const SAFETY = 1200
  const usable = pageHeight - SAFETY
  const titleH = titleLineCount * (titlePt * 23 + 200)
  const subH = hasSubtitle ? (12 * 23 + 600) : 0
  const engH = hasEnglishLabel ? (9 * 23 + 600) : 0
  const metaH = metaLineCount * (10 * 23 + 100)
  const implicit = 3 * 300
  const content = titleH + subH + engH + metaH + fixedHeight + implicit
  const remaining = Math.max(usable - content, 400)
  const FOOTER_MIN = 800
  const rawTop = Math.floor(remaining * 0.45)
  const rawBottom = Math.floor(remaining * 0.45)
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN)
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400)
  return { topSpacing, bottomSpacing }
}

// ===== Cover R1 =====
function buildCoverR1(config) {
  const padL = 1200, padR = 800
  const availableWidth = 11906 - padL - padR - 300
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 36, 24)
  const titleSize = titlePt * 2
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  })
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 }
  const children = []
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }))
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split('').join(' '), size: 18, color: P.accent, font: { ascii: 'Arial' }, characterSpacing: 40 })],
    }))
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: 'atLeast' },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true, color: P.titleColor, font: { ascii: 'Arial', eastAsia: 'Arial' } })],
    }))
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.subtitleColor, font: { ascii: 'Arial' } })],
    }))
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200, right: padR }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: P.metaColor, font: { ascii: 'Arial' } })],
    }))
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }))
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || '', size: 16, color: P.footerColor, font: { ascii: 'Arial' } }),
      new TextRun({ text: '                                        ' }),
      new TextRun({ text: config.footerRight || '', size: 16, color: P.footerColor, font: { ascii: 'Arial' } }),
    ],
  }))
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: 'exact' },
      children: [new TableCell({ shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders, children })],
    })],
  })]
}

// ===== Component builders =====
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 30, color: HEAD, font: HFONT })],
  })
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2, spacing: { before: 260, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 26, color: HEAD, font: HFONT })],
  })
}
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.LEFT, spacing: { line: 312, after: opts.after ?? 120 },
    children: [new TextRun({ text, size: 22, color: BODY, font: FONT })],
  })
}
function bodyRuns(runs, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.LEFT, spacing: { line: 312, after: opts.after ?? 120 },
    children: runs,
  })
}
function link(url, label) {
  return new ExternalHyperlink({
    children: [new TextRun({ text: label || url, size: 18, color: LINKC, underline: {}, font: FONT })],
    link: url,
  })
}
function bullet(runs, level = 0) {
  return new Paragraph({
    bullet: { level }, spacing: { line: 312, after: 60 },
    children: runs,
  })
}
function caption(text) {
  return new Paragraph({
    keepNext: true, spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text, bold: true, size: 20, color: BODY, font: FONT })],
  })
}
function cellPara(runs, align = AlignmentType.LEFT) {
  return new Paragraph({ alignment: align, spacing: { line: 312 }, children: runs })
}
function tcell(runsOrText, { w, fill, bold, color, size = 18 } = {}) {
  const runs = typeof runsOrText === 'string'
    ? [new TextRun({ text: runsOrText, size, bold: !!bold, color: color || BODY, font: FONT })]
    : runsOrText
  return new TableCell({
    width: { size: w, type: WidthType.PERCENTAGE },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: fill ? { type: ShadingType.CLEAR, fill } : undefined,
    children: [cellPara(runs)],
  })
}
function styledTable(headers, widths, rows) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: P.primary },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: P.primary },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [
      new TableRow({
        tableHeader: true, cantSplit: true,
        children: headers.map((t, i) => new TableCell({
          width: { size: widths[i], type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
          margins: { top: 70, bottom: 70, left: 100, right: 100 },
          children: [cellPara([new TextRun({ text: t, bold: true, size: 18, color: P.table.headerText, font: FONT })])],
        })),
      }),
      ...rows,
    ],
  })
}

module.exports = { buildCoverR1, h1, h2, body, bodyRuns, link, bullet, caption, tcell, styledTable, cellPara, P, BODY, HEAD, ST_OK, ST_OK2, ST_WARN, FONT, HFONT }

/**
 * Unduh PDF kunci bukti Kriteria 1 dari Drive resmi → /tmp/unita_docs/ lalu ekstrak teks.
 * Jalankan: bun run scripts/unduh_pdf_unita.ts /tmp/at.txt
 */
import { spawnSync } from 'node:child_process'

const AT = (await Bun.file(process.argv[2]!).text()).trim()
const OUT = '/tmp/unita_docs'
spawnSync('mkdir', ['-p', OUT])

const targets: { label: string; folder: string; match: RegExp }[] = [
  { label: 'kebijakan_2026', folder: '11x6M8HvM7nHWdfD_CsrFjvCrGEDfUqe1', match: /KEBIJAKAN MUTU 2026/i },
  { label: 'standar_mutu_2026', folder: '1I55T51IUX5OPeJaE7lzyy-jnJ0gDFQgH', match: /STANDAR MUTU 2026/i },
  { label: 'sk_ppm_2026', folder: '1uodnNKEY0TbvuXFX3X86n-wVWjkw1LyO', match: /SK PPM 2026/i },
  { label: 'sk_manual_2025', folder: '1x6_ruVFx9h_yloFu5fJQRUEFgk0TzdvZ', match: /SK MANUAL MUTU 2025/i },
  { label: 'pendokumentasian_2025', folder: '11RRu3-AgG_XA0DGOr3TayoGmIjdCWfpJ', match: /Pendokumentasian SPMI UNITA 2025/i },
  { label: 'ami_2024_2025', folder: '1ldaBdfVsOfiwJlKqFiLLiDmUOPT3gQNA', match: /2024-2025/i },
  { label: 'rtm_2025genap', folder: '1UHmXFxF5qE6wSqezJuS4fT0YBE5brUAN', match: /RTM_2025 Genap/i },
]

async function cari(folder: string, re: RegExp): Promise<{ id: string; name: string } | null> {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files?q='${folder}'+in+parents+and+trashed%3Dfalse&fields=files(id,name,mimeType)&pageSize=100&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { authorization: `Bearer ${AT}` } },
  )
  const j = (await r.json()) as { files?: { id: string; name: string; mimeType: string }[] }
  return (j.files || []).find(f => re.test(f.name)) || null
}

for (const t of targets) {
  const f = await cari(t.folder, t.match)
  if (!f) {
    console.log(`!! tidak ketemu: ${t.label}`)
    continue
  }
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media&supportsAllDrives=true`, {
    headers: { authorization: `Bearer ${AT}` },
  })
  if (!r.ok) {
    console.log(`!! gagal unduh ${t.label}: HTTP ${r.status}`)
    continue
  }
  const buf = await r.arrayBuffer()
  const path = `${OUT}/${t.label}.pdf`
  await Bun.write(path, buf)
  const x = spawnSync('pdftotext', [path, path.replace('.pdf', '.txt')])
  if (x.status !== 0) {
    console.log(`   ${t.label}: pdftotext gagal (bukan PDF?) ${Math.round(buf.byteLength / 1024)}KB`)
    continue
  }
  console.log(`✓ ${t.label} (${Math.round(buf.byteLength / 1024)}KB) → ${path.replace('.pdf', '.txt')}`)
}

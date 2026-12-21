/**
 * Daftar isi 15 folder bukti Kriteria 1 (butir 1-3) di Google Drive resmi.
 * Jalankan: bun run scripts/isi_folder_drive.ts /tmp/at.txt
 */
const AT = (await Bun.file(process.argv[2]!).text()).trim()

const folders: Record<string, string> = {
  'B1-1 SK organisasi PM & GPM/UPM': '1uodnNKEY0TbvuXFX3X86n-wVWjkw1LyO',
  'B1-2 Bukti sosialisasi standar': '1Xs3mpHRT7MfafLJX8jqH9kVcPTUbiZhw',
  'B1-3 Laporan aplikasi SPMI Kemdiktisaintek': '1pfY8YNI6INLsogYwvBB7yMYEMF39A4-n',
  'B1-4 Kebijakan SPMI': '11x6M8HvM7nHWdfD_CsrFjvCrGEDfUqe1',
  'B1-5 Standar/kriteria/norma/acuan mutu': '1I55T51IUX5OPeJaE7lzyy-jnJ0gDFQgH',
  'B1-6 Pedoman pendokumentasian SPMI': '11RRu3-AgG_XA0DGOr3TayoGmIjdCWfpJ',
  'B2-1 Laporan AMI 3 tahun': '1ldaBdfVsOfiwJlKqFiLLiDmUOPT3gQNA',
  'B2-2 Temuan PTK/PTPP': '1VGdTc-MFQA_-jHoZfMimkJdAFlHbtGwF',
  'B2-3 Notulen & laporan RTM': '1UHmXFxF5qE6wSqezJuS4fT0YBE5brUAN',
  'B2-4 SK revisi/peningkatan standar': '1x6_ruVFx9h_yloFu5fJQRUEFgk0TzdvZ',
  'B2-5 Jadwal siklus PPEPP': '19JN_6-jNhpRhBjw5q6ockBZcvOZRDuzl',
  'B2-6 Bukti implementasi PPEPP': '18ZTFtAmzn92ZfxOLvrkMwG55ylc534DH',
  'B3-1 Laporan tahunan SPMI 3 tahun': '1_uVnIPMrBddD0ZV-MquuGD62sfwc9mji',
  'B3-2 Pedoman pendokumentasian & pelaporan PD Dikti': '13aOmcfjU49hwbdjFv9sGddqegt_r7xvM',
  'B3-3 Dashboard/sistem informasi mutu': '18iKW0I8GxrEVde97PTA9Mx9PDpMnYYwn',
}

for (const [label, id] of Object.entries(folders)) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files?q='${id}'+in+parents+and+trashed%3Dfalse&fields=files(name,mimeType,size)&pageSize=50&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { authorization: `Bearer ${AT}` } },
  )
  if (!r.ok) {
    console.log(`## ${label} — HTTP ${r.status}`)
    continue
  }
  const j = (await r.json()) as { files?: { name: string; mimeType: string }[] }
  console.log(`## ${label} (${j.files?.length || 0} item)`)
  for (const f of j.files || []) console.log(`   - ${f.name}`)
}

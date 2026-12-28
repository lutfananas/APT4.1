/**
 * POST /api/ai — asisten AI (NVIDIA NIM) untuk editor narasi butir LED.
 *
 * - Kunci API hanya di rahasia Pages `NVIDIA_API_KEY` (tidak pernah dikirim ke browser).
 * - Hanya pengguna yang boleh menulis butir tsb (canWrite isian/kode) yang dapat memakai.
 * - Konteks butir (aspek, syarat Unggul, pertanyaan, kunci, kerangka) diambil dari data server,
 *   bukan dari klien.
 * - PENGETAHUAN APLIKASI: seluruh isian terbaru (profil, jadwal, naskah, LKPT, narasi butir
 *   lain) dibaca langsung dari D1 pada setiap permintaan dan disuntik ke prompt sistem —
 *   pembaruan isian otomatis dikenal AI tanpa pelatihan ulang (bisa dimatikan klien via
 *   pakai_data: false; aksi gambar tidak memakainya).
 * - Modalitas: aksi "gambar" → model visi-bahasa (VLM); aksi lain → model teks (LLM).
 *   Tiap modalitas punya daftar model cadangan; model berikutnya dicoba bila yang pertama gagal.
 * - Respons: aliran teks polos (hanya isi jawaban; jejak "reasoning" model dibuang).
 * - Pembatasan: maks. AI_LIMIT permintaan/jam/pengguna (dicatat di AuditLog, tanpa isi narasi).
 */
import raw from '../../src/data/accreditation.json'
import type { LkptGridSpec } from '../../src/lib/accreditation'
import { arahTren, isiDenganHitungan } from '../../src/lib/lkpt-hitung'
import { hitungIndikator, semuaIsian } from '../../src/lib/lkpt-indikator'
import { audit, canWrite, getSessionUser, JERR, type FCtx } from './_lib'

interface AiEnv {
  NVIDIA_API_KEY?: string
  NVIDIA_TEXT_MODELS?: string
  NVIDIA_VISION_MODELS?: string
}

type Butir = {
  kode: string
  nama: string
  kriteria: string
  sasaran?: string
  aspek?: string
  ambang_u?: string
  tanya?: string[]
  kunci?: string[]
  bukti_saran?: string[]
  kerangka?: string
  tabel_lkpt?: string
}
const INS = (raw as unknown as { INS: Butir[] }).INS
const INS_BY = new Map<string, Butir>(INS.map(x => [x.kode, x]))

// ==== Pengetahuan aplikasi — dibaca langsung dari basis data pada SETIAP permintaan,
// sehingga setiap pembaruan isian otomatis dikenal AI tanpa pelatihan ulang. ====

/** Baris LKPT di accreditation.json: [key, nomor tabel, nama, kode butir LED (boleh beberapa, dipisah koma), sumber, uraian, ketentuan, indikator panduan?]. */
const LKPT_INFO = new Map<string, { tabel: string; nama: string; butir: string }>()
for (const r of raw.LKPT as unknown as string[][]) LKPT_INFO.set(r[0], { tabel: r[1], nama: r[2], butir: r[3] })
type GridInfo = { mode?: string; versi?: string; columns?: { key: string; label: string }[]; rows?: { key: string; label: string }[] }
const GRID = raw.LKPT_GRID as unknown as Record<string, GridInfo>
/** Format lama (panduan 2025) — label untuk isian yang belum dipindah ke format 2026. */
const ARSIP = raw.LKPT_ARSIP as unknown as Record<string, { ke: string; nama: string; grid: GridInfo }>

/** HTML tersanitasi → teks polos (tag <img> dibuang agar dataURL base64 tidak masuk prompt). */
export function stripHtml(html: string): string {
  return html
    .replace(/<img\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Potong pada batas kata + tandai lanjutan. */
export function potong(s: string, n: number): string {
  const t = s.trim()
  if (t.length <= n) return t
  return t.slice(0, n - 1).replace(/\s+\S*$/, '') + ' …'
}

export type AppDB = {
  isian: Record<string, Record<string, unknown>>
  lkpt: Record<string, Record<string, unknown>>
  naskah: Record<string, Record<string, unknown>>
  profil: Record<string, Record<string, unknown>>
  jadwal: Record<string, Record<string, unknown>>
  n: number
}

/** Muat seluruh isian aplikasi dari D1. Gagal → null (AI tetap jalan tanpa pengetahuan). */
async function muatIsian(ctx: FCtx): Promise<AppDB | null> {
  try {
    const { results } = await ctx.env.DB.prepare('SELECT category, itemKey, data FROM "Entry"').all<{
      category: string
      itemKey: string
      data: string
    }>()
    const db: AppDB = { isian: {}, lkpt: {}, naskah: {}, profil: {}, jadwal: {}, n: 0 }
    for (const r of results || []) {
      let j: unknown
      try {
        j = JSON.parse(r.data)
      } catch {
        continue
      }
      if (!j || typeof j !== 'object') continue
      db.n++
      const o = j as Record<string, unknown>
      if (r.category === 'profil') db.profil[r.itemKey] = o
      else if (r.category === 'isian') db.isian[r.itemKey] = o
      else if (r.category === 'lkpt') db.lkpt[r.itemKey] = o
      else if (r.category === 'naskah') db.naskah[r.itemKey] = o
      else if (r.category === 'jadwal') db.jadwal[r.itemKey] = o
    }
    return db.n ? db : null
  } catch {
    return null
  }
}

const SV = (o: Record<string, unknown> | undefined, k: string): string => (typeof o?.[k] === 'string' ? (o[k] as string).trim() : '')

/** Digest seluruh isian (profil, jadwal, naskah, LKPT, narasi butir lain) — ringkas & berbatas ukuran. */
export function konteksAplikasi(db: AppDB, kodeAktif: string): string {
  const out: string[] = []

  // Profil institusi + tim
  const idn = db.profil['identitas']
  const tim = db.profil['tim']
  if (idn || tim) {
    const p: string[] = []
    if (idn) {
      for (const [k, v] of Object.entries(idn)) {
        if (k === 'sk_url' || k === 'prodi' || k.startsWith('diubah')) continue
        if (!v || typeof v !== 'string' || !v.trim()) continue
        p.push(`${k}: ${potong(v, 120)}`)
      }
      const prodi = idn['prodi']
      if (Array.isArray(prodi) && prodi.length) {
        const rows = (prodi as Record<string, string>[]).slice(0, 12)
        const isi = rows.map(r => `${SV(r, 'jenjang')} ${SV(r, 'prodi')} ${SV(r, 'status')}`).filter(Boolean).join('; ')
        if (isi) p.push(`prodi (${prodi.length} data): ${isi}`)
      }
    }
    const ang = (Array.isArray(tim?.['anggota']) ? tim?.['anggota'] : []) as Record<string, string>[]
    const nama = ang.map(a => SV(a, 'nama') + (SV(a, 'peran') ? ` (${SV(a, 'peran')})` : '')).filter(Boolean)
    if (nama.length) p.push(`tim akreditasi: ${nama.slice(0, 12).join('; ')}`)
    if (p.length) out.push('PROFIL INSTITUSI:\n- ' + p.join('\n- '))
  }

  // Jadwal akreditasi
  const jd = Object.values(db.jadwal).slice(0, 10)
  const jdL = jd
    .map(v => `- ${SV(v, 'tahap')}: ${SV(v, 'mulai')} s.d. ${SV(v, 'selesai')} (${SV(v, 'status') || '-'})`)
    .filter(l => l.length > 8)
  if (jdL.length) out.push('JADWAL AKREDITASI:\n' + jdL.join('\n'))

  // Naskah akreditasi
  const nk = Object.entries(db.naskah).slice(0, 6)
  if (nk.length) {
    out.push(
      'NASKAH AKREDITASI:\n' +
        nk.map(([k, v]) => `- ${k}: status ${SV(v, 'status') || '-'}${SV(v, 'penulis') ? `, penulis ${SV(v, 'penulis')}` : ''}`).join('\n'),
    )
  }

  // LKPT — ringkasan seluruh tabel; tabel milik butir aktif dibedah detail
  const tabelAktif = (INS_BY.get(kodeAktif)?.tabel_lkpt || '').split(/,\s*/)
  const cariTabel = (cocok: (v: { tabel: string; butir: string }) => boolean) => [...LKPT_INFO].filter(([, v]) => cocok(v)).map(([k]) => k)
  const perButir = cariTabel(v => v.butir.split(/,\s*/).includes(kodeAktif))
  const relKeys = new Set(perButir.length ? perButir : cariTabel(v => tabelAktif.includes(v.tabel)))
  const lk = Object.entries(db.lkpt)
  const semua = semuaIsian(db.lkpt)
  if (lk.length) {
    const ringkas: string[] = []
    let detail = ''
    for (const [key, v] of lk) {
      const info = LKPT_INFO.get(key)
      const label = info ? `${info.tabel} — ${info.nama} (butir ${info.butir})` : ARSIP[key] ? `${ARSIP[key].nama} (format lama)` : key
      const cat = SV(v, 'catatan')
      const ter = v['terisi']
      ringkas.push(
        `- ${key} ${label}: ${SV(v, 'status') || 'status kosong'}${ter !== undefined && ter !== '' ? `, terisi ${ter}` : ''}${cat ? `; catatan: ${potong(cat, 120)}` : ''}`,
      )
      if (relKeys.has(key) || (!info && relKeys.has(ARSIP[key]?.ke))) {
        // Isian yang belum dipindah ke format 2026 dibaca dengan label format lamanya.
        const formatLama = !GRID[key] || (!!GRID[key].versi && v['versi'] !== GRID[key].versi)
        const g = formatLama ? ARSIP[key]?.grid : GRID[key]
        const kol = new Map((g?.columns || []).map(c => [c.key, c.label]))
        const bar = new Map((g?.rows || []).map(r => [r.key, r.label]))
        const sel: string[] = []
        let cells = v['cells'] as Record<string, Record<string, string>> | undefined
        let rowsDyn = v['rows'] as Record<string, string>[] | undefined
        if (!formatLama) {
          // Kolom & baris hitungan tidak disimpan — dihitung saat dibaca.
          const penuh = isiDenganHitungan(GRID[key] as unknown as LkptGridSpec, { cells: cells || {}, rows: Array.isArray(rowsDyn) ? rowsDyn : [], bidang: '' }, semua)
          cells = penuh.cells
          rowsDyn = penuh.rows
        }
        if (cells && typeof cells === 'object') {
          for (const [rk, cv] of Object.entries(cells)) {
            const isi = Object.entries(cv || {}).filter(([ck, w]) => ck !== '__label' && String(w).trim() !== '')
            const nama = rk === '__footer__' ? 'Jumlah' : bar.get(rk) || cv?.__label || rk
            if (isi.length) sel.push(`${nama}: ` + isi.map(([ck, w]) => `${kol.get(ck) || ck}=${w}`).join(', '))
          }
        }
        if (Array.isArray(rowsDyn)) {
          rowsDyn.slice(0, 15).forEach((r, i) => {
            const isi = Object.entries(r || {}).filter(([, w]) => String(w).trim() !== '')
            if (isi.length) sel.push(`baris ${i + 1}: ` + isi.map(([ck, w]) => `${kol.get(ck) || ck}=${w}`).join(', '))
          })
        }
        const bid = SV(v, 'bidang')
        if (bid) sel.push(`bidang diferensiasi misi: ${bid}`)
        const ind = info ? hitungIndikator(key, semua).filter(x => x.nilai) : []
        if (sel.length && ind.length) sel.push(...ind.map(x => `HASIL HITUNGAN ${x.kode} (${x.nama}) = ${x.nilai}${x.tren ? ` (${arahTren(x.nilai).toLowerCase()})` : ''}${x.ambang ? `; ambang Unggul ${x.ambang}` : ''}`))
        if (sel.length) detail += `\nISIAN TERSEDIA PADA ${key}${info ? ` (${info.tabel})` : ''} — kutip bila relevan:\n- ` + sel.map(s => potong(s, 160)).join('\n- ')
      }
    }
    out.push('DATA LKPT (tabel kinerja):\n' + ringkas.join('\n') + detail)
  }

  // Narasi butir lain yang sudah berisi — sekriteria diberi ruang lebih besar
  const krAktif = INS_BY.get(kodeAktif)?.kriteria
  const bag: string[] = []
  let anggaran = 16_000
  for (const b of INS) {
    if (b.kode === kodeAktif) continue
    const d = db.isian[b.kode]
    if (!d) continue
    const teks = stripHtml(SV(d, 'analisis'))
    if (teks.length < 60) continue
    const alokasi = Math.min(b.kriteria === krAktif ? 900 : 380, anggaran)
    if (alokasi < 120) break
    const bukti = Array.isArray(d['bukti']) ? (d['bukti'] as { nama?: unknown }[]).map(x => (typeof x?.nama === 'string' ? x.nama : '')).filter(Boolean) : []
    const kel =
      `BUTIR ${b.kode} — ${b.nama} [${b.kriteria}] · status ${SV(d, 'status') || '-'}${SV(d, 'sim_u') === 'ya' ? ' · simulasi: memenuhi Unggul' : SV(d, 'sim_u') === 'tidak' ? ' · simulasi: belum Unggul' : ''}` +
      (bukti.length ? ` · bukti: ${bukti.slice(0, 4).join(', ')}` : '') +
      `\n${potong(teks, alokasi)}`
    bag.push(kel)
    anggaran -= kel.length
  }
  if (bag.length) out.push('NARASI BUTIR LAIN YANG SUDAH TERISI (kutip fakta bila relevan; jangan ditulis ulang):\n' + bag.join('\n\n'))

  return out.join('\n\n')
}

const NIM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions'
// Diuji 2026-12 (kunci NVIDIA aktif): Nemotron 3 Ultra cepat & baik berbahasa Indonesia.
// Inkling 2 Mini (model thinking) & Mistral Large 4 sebagai cadangan; urutan dapat
// ditimpa lewat rahasia Pages NVIDIA_TEXT_MODELS (dipisah koma).
const TEXT_MODELS = ['nvidia/nemotron-3-ultra-550b-a55b', 'thinkingmachines/inkling-2-mini', 'mistralai/mistral-large-4-1t-a52b']
const VISION_MODELS = ['nvidia/nemotron-3.5-super-vl-120b-a12b', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning']

const AI_LIMIT = 40 // per jam per pengguna
const MAX_TEKS = 24_000
const MAX_PILIHAN = 8_000
const MAX_INSTRUKSI = 1_500
const MAX_GAMBAR = 3
const MAX_GAMBAR_LEN = 360_000 // ±260 KB biner per gambar (klien mengecilkan ke ±170 KB)
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

const AKSI = ['draf', 'lanjutkan', 'perbaiki', 'ringkas', 'kembangkan', 'telaah', 'gambar', 'bebas'] as const
type Aksi = (typeof AKSI)[number]

function listModel(v: string | undefined, def: string[]): string[] {
  const l = (v || '').split(',').map(s => s.trim()).filter(Boolean)
  return l.length ? l : def
}

const list = (xs?: string[]) => (xs && xs.length ? xs.map(x => `- ${x}`).join('\n') : '-')

function systemPrompt(b: Butir, konteks = ''): string {
  const dasar = [
    'Anda adalah asisten penulis Laporan Evaluasi Diri (LED) Akreditasi Perguruan Tinggi (APT) untuk UNITA, sebuah perguruan tinggi di Indonesia yang menargetkan status Unggul.',
    '',
    'ATURAN WAJIB:',
    '1. Tulis dalam Bahasa Indonesia baku, gaya akademik-institusional, kalimat aktif, padat, tanpa basa-basi.',
    '2. JANGAN mengarang fakta: angka, persentase, tahun, nomor SK/peraturan, nama dokumen, nama orang, atau nama unit yang tidak ada di teks pengguna. Bila data dibutuhkan tetapi tidak tersedia, tulis penanda [isi: keterangan data yang dibutuhkan].',
    '3. Jangan menyebut nomor peraturan perundang-undangan kecuali tertulis di teks pengguna.',
    '4. Tunjukkan siklus PPEPP (penetapan → pelaksanaan → evaluasi → pengendalian → peningkatan) dan dampak/hasil yang membaik, sesuai yang dinilai asesor.',
    '5. Format keluaran: Markdown ringan saja — "## " untuk subjudul, paragraf dipisah baris kosong, "- " untuk poin, "1. " untuk daftar bernomor, **tebal** seperlunya. Tanpa tabel, tanpa blok kode, tanpa emoji.',
    '6. Langsung berikan isi yang diminta. Jangan menulis kalimat pembuka/penutup seperti "Berikut adalah…" atau "Semoga membantu".',
    '',
    `BUTIR ${b.kode} — ${b.nama}`,
    `Kriteria: ${b.kriteria}${b.sasaran ? ` · Sasaran: ${b.sasaran}` : ''}`,
    `Aspek yang dinilai: ${b.aspek || '-'}`,
    `Syarat peringkat Unggul: ${b.ambang_u || '-'}`,
    'Pertanyaan yang harus dijawab narasi:',
    list(b.tanya),
    'Kunci penilaian asesor:',
    list(b.kunci),
    'Bukti dukung yang disarankan:',
    list(b.bukti_saran),
  ]
  if (!konteks) return dasar.join('\n')
  return [
    ...dasar,
    '',
    '7. PENGETAHUAN APLIKASI di bawah berisi data riil UNITA yang dibaca langsung dari basis data aplikasi saat permintaan ini (profil, jadwal, LKPT, narasi butir lain). Anggap itu fakta resmi: kutip dan pakai bila relevan dengan butir ini — tetap jangan mengarang data yang tidak ada di sana maupun di teks pengguna.',
    '',
    '═══ PENGETAHUAN APLIKASI TERKINI (bacaan langsung basis data UNITA) ═══',
    konteks,
  ].join('\n')
}

function userPrompt(aksi: Aksi, b: Butir, teks: string, pilihan: string, instruksi: string, nGambar: number): string {
  const narasi = teks ? `NARASI SAAT INI:\n"""\n${teks}\n"""` : 'NARASI SAAT INI: (masih kosong)'
  const sasaran = pilihan ? `BAGIAN YANG DIPILIH PENGGUNA:\n"""\n${pilihan}\n"""` : ''
  const tambahan = instruksi ? `\nINSTRUKSI TAMBAHAN PENGGUNA: ${instruksi}` : ''
  switch (aksi) {
    case 'draf':
      return [
        `Susun draf narasi LED lengkap untuk butir ${b.kode} (±600–900 kata) yang menjawab setiap pertanyaan butir secara berurutan dengan subjudul.`,
        'Pakai fakta yang ada di narasi saat ini dan kerangka berikut; sisanya beri penanda [isi: …].',
        `KERANGKA:\n"""\n${b.kerangka || '-'}\n"""`,
        narasi,
        tambahan,
      ].join('\n\n')
    case 'lanjutkan':
      return [
        'Lanjutkan narasi di bawah ini dari titik terakhirnya (±200–350 kata). Jangan mengulang yang sudah ada; fokus pada pertanyaan butir yang belum terjawab.',
        narasi,
        tambahan,
      ].join('\n\n')
    case 'perbaiki':
      return [
        `Perbaiki bahasa ${pilihan ? 'bagian yang dipilih' : 'seluruh narasi'}: ejaan (EYD), tata kalimat, koherensi, dan diksi akademik. Pertahankan semua fakta, angka, dan nama apa adanya; jangan menambah klaim baru. Keluarkan HANYA teks hasil perbaikan.`,
        pilihan ? sasaran : narasi,
        pilihan ? `Konteks (jangan ditulis ulang):\n"""\n${teks.slice(0, 6000)}\n"""` : '',
        tambahan,
      ].join('\n\n')
    case 'ringkas':
      return [
        `Ringkas ${pilihan ? 'bagian yang dipilih' : 'narasi'} menjadi ±50–60% panjang semula tanpa membuang fakta, angka, dan bukti penting. Keluarkan HANYA teks ringkasannya.`,
        pilihan ? sasaran : narasi,
        tambahan,
      ].join('\n\n')
    case 'kembangkan':
      return [
        `Kembangkan ${pilihan ? 'bagian yang dipilih' : 'narasi'} menjadi lebih analitis: tambahkan penjelasan mekanisme, keterkaitan dengan siklus PPEPP, dan dampak. Fakta baru yang belum ada wajib berupa penanda [isi: …]. Keluarkan HANYA teks hasil pengembangan.`,
        pilihan ? sasaran : narasi,
        tambahan,
      ].join('\n\n')
    case 'telaah':
      return [
        `Telaah narasi butir ${b.kode} seperti asesor APT terhadap syarat Unggul dan kunci penilaian. Keluarkan:`,
        '## Penilaian singkat\n(1 paragraf: seberapa dekat dengan syarat Unggul)',
        '## Yang sudah kuat\n(poin)',
        '## Yang belum terjawab / lemah\n(poin, sebut pertanyaan butir yang belum dijawab)',
        '## Data & bukti yang perlu ditambahkan\n(poin konkret)',
        '## Saran perbaikan kalimat\n(maks. 3 contoh kalimat perbaikan)',
        narasi,
        tambahan,
      ].join('\n\n')
    case 'gambar':
      return [
        `Pengguna melampirkan ${nGambar} gambar (grafik/tabel/foto dokumen) sebagai bahan narasi butir ${b.kode}.`,
        'Baca isi gambar dengan cermat. Tulis 1–3 paragraf narasi LED yang: (a) menyebut apa yang ditunjukkan gambar, (b) membaca angka/tren yang benar-benar terlihat, (c) menafsirkan maknanya bagi butir ini, (d) menyebut tindak lanjut bila relevan. Bila teks di gambar tidak terbaca jelas, katakan [isi: angka dari gambar].',
        'Awali dengan kalimat rujukan seperti "Sebagaimana ditunjukkan pada Gambar [isi: nomor], …".',
        teks ? `Konteks narasi (jangan ditulis ulang):\n"""\n${teks.slice(0, 5000)}\n"""` : '',
        tambahan,
      ].join('\n\n')
    case 'bebas':
    default:
      return [
        `PERMINTAAN PENGGUNA: ${instruksi || '(kosong)'}`,
        pilihan ? sasaran : '',
        narasi,
      ].join('\n\n')
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** SSE NIM → teks polos: hanya delta.content (reasoning_content diabaikan). */
function sseToText(): TransformStream<Uint8Array, Uint8Array> {
  const dec = new TextDecoder()
  const enc = new TextEncoder()
  let buf = ''
  const handle = (line: string, ctrl: TransformStreamDefaultController<Uint8Array>) => {
    const l = line.trim()
    if (!l.startsWith('data:')) return
    const p = l.slice(5).trim()
    if (!p || p === '[DONE]') return
    try {
      const j = JSON.parse(p) as { choices?: { delta?: { content?: string | null } }[] }
      const c = j.choices?.[0]?.delta?.content
      if (c) ctrl.enqueue(enc.encode(c))
    } catch {
      /* potongan non-JSON: abaikan */
    }
  }
  return new TransformStream({
    transform(chunk, ctrl) {
      buf += dec.decode(chunk, { stream: true })
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        handle(buf.slice(0, i), ctrl)
        buf = buf.slice(i + 1)
      }
    },
    flush(ctrl) {
      if (buf) handle(buf, ctrl)
    },
  })
}

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)
  const env = ctx.env as unknown as AiEnv
  const key = env.NVIDIA_API_KEY
  if (!key) return JERR('Fitur AI belum diaktifkan: admin perlu memasang rahasia NVIDIA_API_KEY.', 503)

  const body = (await ctx.request.json().catch(() => null)) as Record<string, unknown> | null
  const kode = str(body?.kode, 16)
  const aksi = str(body?.aksi, 16) as Aksi
  const b = INS.find(x => x.kode === kode)
  if (!b || !AKSI.includes(aksi)) return JERR('Permintaan tidak valid', 400)
  if (!canWrite(user, 'isian', kode)) {
    await audit(ctx, user.username, 'denied', `ai/${kode}`, 'Tanpa izin tulis')
    return JERR('Anda tidak memiliki izin menulis pada butir ini', 403)
  }

  const teks = str(body?.teks, MAX_TEKS).trim()
  const pilihan = str(body?.pilihan, MAX_PILIHAN).trim()
  const instruksi = str(body?.instruksi, MAX_INSTRUKSI).trim()
  const gambar = Array.isArray(body?.gambar) ? (body!.gambar as unknown[]).filter((g): g is string => typeof g === 'string') : []
  if (aksi === 'bebas' && !instruksi) return JERR('Tulis dulu perintah untuk AI', 400)
  if (aksi === 'gambar') {
    if (!gambar.length) return JERR('Pilih minimal satu gambar', 400)
    if (gambar.length > MAX_GAMBAR) return JERR(`Maksimal ${MAX_GAMBAR} gambar per permintaan`, 400)
    if (gambar.some(g => g.length > MAX_GAMBAR_LEN || !IMG_RE.test(g))) return JERR('Format/ukuran gambar tidak didukung', 400)
  }
  if (['perbaiki', 'ringkas', 'kembangkan', 'telaah', 'lanjutkan'].includes(aksi) && !teks && !pilihan)
    return JERR('Narasi masih kosong — tulis dulu atau gunakan "Buat draf".', 400)

  // Batas pemakaian per jam (hitung dari AuditLog).
  const sejak = new Date(Date.now() - 3600_000).toISOString()
  const pakai = await ctx.env.DB.prepare('SELECT COUNT(*) AS n FROM "AuditLog" WHERE username = ? AND action = ? AND createdAt > ?')
    .bind(user.username, 'ai', sejak)
    .first<{ n: number }>()
  const batas = user.role === 'admin' ? AI_LIMIT * 3 : AI_LIMIT
  if ((pakai?.n || 0) >= batas) return JERR(`Batas ${batas} permintaan AI per jam tercapai. Coba lagi nanti.`, 429)

  // Pengetahuan aplikasi: baca seluruh isian TERBARU dari D1 (kecuali aksi gambar & bila
  // dimatikan klien). Dibaca saat permintaan → setiap pembaruan isian otomatis dikenal AI.
  const pakaiData = body?.pakai_data !== false
  let konteks = ''
  let nEntri = 0
  if (pakaiData && aksi !== 'gambar') {
    const db = await muatIsian(ctx)
    if (db) {
      konteks = konteksAplikasi(db, kode)
      nEntri = db.n
    }
  }

  const visi = aksi === 'gambar'
  const models = visi ? listModel(env.NVIDIA_VISION_MODELS, VISION_MODELS) : listModel(env.NVIDIA_TEXT_MODELS, TEXT_MODELS)
  const up = userPrompt(aksi, b, teks, pilihan, instruksi, gambar.length)
  const content: unknown = visi
    ? [{ type: 'text', text: up }, ...gambar.map(url => ({ type: 'image_url', image_url: { url } }))]
    : up

  let lastErr = ''
  for (const model of models) {
    let r: Response
    try {
      r = await fetch(NIM_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'text/event-stream' },
        body: JSON.stringify({
          model,
          stream: true,
          temperature: aksi === 'perbaiki' || aksi === 'gambar' ? 0.2 : 0.5,
          top_p: 0.9,
          max_tokens: aksi === 'draf' ? 3000 : 1800,
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            { role: 'system', content: systemPrompt(b, konteks) },
            { role: 'user', content },
          ],
        }),
      })
    } catch (e) {
      lastErr = e instanceof Error ? e.message : 'jaringan'
      continue
    }
    if (!r.ok || !r.body) {
      const t = await r.text().catch(() => '')
      lastErr = `${r.status} ${t.slice(0, 160)}`
      if (r.status === 401 || r.status === 403) break // kunci salah: model lain juga akan gagal
      continue
    }
    await audit(ctx, user.username, 'ai', `isian/${kode}`, `${aksi} · ${model}${gambar.length ? ` · ${gambar.length} gambar` : ''}${nEntri ? ` · pengetahuan(${nEntri} entri)` : ''}`)
    return new Response(r.body.pipeThrough(sseToText()), {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'x-ai-model': model,
      },
    })
  }
  await audit(ctx, user.username, 'ai-gagal', `isian/${kode}`, `${aksi} · ${lastErr.slice(0, 200)}`)
  const kunciSalah = /^40[13]\b/.test(lastErr)
  return JERR(
    kunciSalah
      ? 'Kunci NVIDIA ditolak (tidak valid/kedaluwarsa). Admin perlu memperbarui NVIDIA_API_KEY.'
      : visi
        ? 'Model visi NVIDIA sedang tidak tersedia. Coba lagi beberapa saat lagi.'
        : 'Layanan AI NVIDIA sedang tidak tersedia. Coba lagi beberapa saat lagi.',
    502,
  )
}

/**
 * Klien asisten AI narasi (NVIDIA NIM lewat /api/ai).
 * - mintaAi: kirim permintaan, terima aliran teks bertahap.
 * - mdToHtml: Markdown ringan → HTML aman (semua teks di-escape; hanya tag yang kita buat sendiri).
 * - siapkanGambar: kecilkan gambar (dataURL/File) agar muat batas inline NIM (±170 KB).
 */

export type AiAksi = 'draf' | 'lanjutkan' | 'perbaiki' | 'ringkas' | 'kembangkan' | 'telaah' | 'gambar' | 'bebas'

export interface AiPermintaan {
  kode: string
  aksi: AiAksi
  teks?: string
  pilihan?: string
  instruksi?: string
  gambar?: string[]
  /** false = jangan sertakan pengetahuan aplikasi (profil/narasi lain/LKPT dari basis data). Default: true. */
  pakai_data?: boolean
}

/** Minta AI; onChunk dipanggil dengan teks kumulatif. Mengembalikan teks akhir + nama model. */
export async function mintaAi(
  req: AiPermintaan,
  onChunk: (sofar: string) => void,
  signal?: AbortSignal,
): Promise<{ teks: string; model: string }> {
  const r = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(req),
    signal,
  })
  if (!r.ok || !r.body) {
    let msg = `Gagal (${r.status})`
    try {
      const j = (await r.json()) as { error?: string }
      if (j.error) msg = j.error
    } catch {
      /* bukan JSON */
    }
    throw new Error(msg)
  }
  const model = r.headers.get('x-ai-model') || ''
  const rd = r.body.getReader()
  const dec = new TextDecoder()
  let all = ''
  for (;;) {
    const { done, value } = await rd.read()
    if (done) break
    all += dec.decode(value, { stream: true })
    onChunk(bersihkanKeluaran(all))
  }
  all += dec.decode()
  const teks = bersihkanKeluaran(all)
  if (!teks.trim()) throw new Error('AI tidak mengembalikan teks. Coba lagi.')
  return { teks, model }
}

/** Buang blok <think>…</think> (bila model tetap bernalar) dan pagar kode pembungkus. */
export function bersihkanKeluaran(s: string): string {
  let t = s.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '')
  t = t.replace(/^\s*```(?:markdown|md|html)?\s*\n/i, '').replace(/\n```\s*$/i, '')
  return t.replace(/^\s+/, '')
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Format inline: **tebal**, *miring*, [isi: …] disorot. Input SUDAH di-escape. */
function inline(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*(?!\s)([^*]+?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/\[(isi:[^\]]{0,200})\]/gi, '<mark>[$1]</mark>')
}

/** Markdown ringan (judul, paragraf, poin, bernomor, tebal/miring) → HTML aman. */
export function mdToHtml(md: string): string {
  const lines = md.replace(/\r\n?/g, '\n').split('\n')
  const out: string[] = []
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null
  let para: string[] = []
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(esc(para.join(' ')))}</p>`)
    para = []
  }
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(esc(i))}</li>`).join('')}</${list.tag}>`)
    list = null
  }
  for (const raw of lines) {
    const l = raw.trim()
    if (!l) {
      flushPara()
      flushList()
      continue
    }
    const h = l.match(/^(#{1,6})\s+(.*)$/)
    if (h) {
      flushPara()
      flushList()
      const tag = h[1].length <= 2 ? 'h2' : 'h3'
      out.push(`<${tag}>${inline(esc(h[2].replace(/\*\*/g, '')))}</${tag}>`)
      continue
    }
    const ul = l.match(/^[-*•]\s+(.*)$/)
    const ol = l.match(/^\d+[.)]\s+(.*)$/)
    if (ul || ol) {
      flushPara()
      const tag = ul ? 'ul' : 'ol'
      if (!list || list.tag !== tag) {
        flushList()
        list = { tag, items: [] }
      }
      list.items.push((ul || ol)![1])
      continue
    }
    flushList()
    para.push(l)
  }
  flushPara()
  flushList()
  return out.join('')
}

/** Ambil sumber gambar data: dari HTML narasi (gambar unggahan yang tersimpan di narasi). */
export function gambarDiNarasi(html: string): string[] {
  const out: string[] = []
  const re = /<img\b[^>]*\ssrc\s*=\s*"(data:image\/[^"]+)"/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) if (!out.includes(m[1])) out.push(m[1])
  return out
}

/** Kecilkan gambar (dataURL atau File) → JPEG ≤ ~170 KB (batas inline NIM ±180 KB). */
export function siapkanGambar(src: string | File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onerror = () => reject(new Error('Gambar tidak dapat dibaca'))
    img.onload = () => {
      let max = 1280
      let q = 0.8
      for (let i = 0; i < 8; i++) {
        const sc = Math.min(1, max / Math.max(img.width, img.height))
        const cv = document.createElement('canvas')
        cv.width = Math.max(1, Math.round(img.width * sc))
        cv.height = Math.max(1, Math.round(img.height * sc))
        const g = cv.getContext('2d')!
        g.fillStyle = '#fff'
        g.fillRect(0, 0, cv.width, cv.height)
        g.drawImage(img, 0, 0, cv.width, cv.height)
        const url = cv.toDataURL('image/jpeg', q)
        if (url.length < 230_000) return resolve(url) // base64 ±170 KB biner
        if (q > 0.55) q -= 0.1
        else max = Math.round(max * 0.8)
      }
      reject(new Error('Gambar terlalu besar'))
    }
    if (typeof src === 'string') img.src = src
    else {
      const rd = new FileReader()
      rd.onerror = () => reject(new Error('Gagal membaca berkas'))
      rd.onload = () => (img.src = String(rd.result))
      rd.readAsDataURL(src)
    }
  })
}

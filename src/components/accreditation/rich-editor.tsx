'use client'

/**
 * RichEditor — editor narasi LED untuk tiap indikator:
 * - Pratinjau inline rapi + tombol "Edit narasi (mode besar)" membuka editor layar penuh.
 * - Toolbar: tebal, miring, garis bawah, coret, judul H2/H3, daftar bullet/angka,
 *   perataan kiri-tengah-kanan-justifikasi, hyperlink, gambar (URL / unggah + kompres),
 *   undo/redo, hapus format, dan sisipkan kerangka jawaban.
 * - Konten disimpan sebagai HTML tersanitasi (payload tetap lewat /api/save, batas ~200KB);
 *   narasi teks polos dari data lama otomatis dikonversi menjadi paragraf.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Eraser, Heading2, Heading3, Image as ImageIcon,
  Italic, Link2, Link2Off, List, ListOrdered, Loader2, Maximize2, Redo2, Sparkles, Strikethrough, Underline, Undo2, Upload, X,
} from 'lucide-react'
import { AiPanel, type TerapkanMode } from './ai-panel'

const LIMIT_KB = 180 // di bawah batas payload D1 (~200KB) agar ada ruang untuk field lain

/** Bersihkan HTML: buang tag berbahaya, atribut event, dan URL javascript:. */
export function sanitizeHtml(html: string): string {
  let t = html
  t = t.replace(/<\s*(script|style|iframe|object|embed|form|link|meta)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
  t = t.replace(/<\s*(script|style|iframe|object|embed|form|link|meta)\b[^>]*\/?\s*>/gi, '')
  t = t.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  t = t.replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"')
  t = t.replace(/(href|src)\s*=\s*("|')\s*data:text\/html[^"']*\2/gi, '$1="#"')
  return t
}

/**
 * Teks polos (kerangka jawaban / narasi data lama) → HTML rapi:
 * - literal <br> di teks diubah menjadi baris baru sungguhan;
 * - setiap baris menjadi paragraf sendiri (spasi turun satu, tanpa tembok teks);
 * - baris penanda blok ("1) …" atau diakhiri ":") ditebalkan;
 * - baris berawalan "- " menjadi daftar poin (bullet) sungguhan.
 */
export function plainToHtml(plain: string): string {
  if (!plain) return ''
  if (/<[a-z][\s\S]*>/i.test(plain)) return plain // sudah berupa HTML (tersimpan dari editor)
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const lines = plain
    .replace(/\r\n?/g, '\n')
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .split('\n')
    .map((l) => l.trim())
  const out: string[] = []
  let bullets: string[] = []
  const flush = () => {
    if (bullets.length) {
      out.push(`<ul>${bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`)
      bullets = []
    }
  }
  for (const l of lines) {
    if (!l) continue
    if (/^-\s+/.test(l)) {
      bullets.push(l.replace(/^-\s+/, ''))
      continue
    }
    flush()
    const isHeader = l.length <= 90 && (/^\d+\)/.test(l) || /:$/.test(l))
    out.push(isHeader ? `<p><strong>${esc(l)}</strong></p>` : `<p>${esc(l)}</p>`)
  }
  flush()
  return out.join('')
}

/** HTML → teks polos (hitung kata + pratinjau darurat). */
export function htmlToPlain(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/** Kompres gambar unggahan → dataURL JPEG (maks sisi 900px) agar payload tetap ringan. */
function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const rd = new FileReader()
    rd.onerror = () => reject(new Error('Gagal membaca berkas'))
    rd.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Bukan gambar yang valid'))
      img.onload = () => {
        const MAX = 900
        const sc = Math.min(1, MAX / Math.max(img.width, img.height))
        const cv = document.createElement('canvas')
        cv.width = Math.max(1, Math.round(img.width * sc))
        cv.height = Math.max(1, Math.round(img.height * sc))
        cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
        resolve(cv.toDataURL('image/jpeg', 0.72))
      }
      img.src = String(rd.result)
    }
    rd.readAsDataURL(file)
  })
}

const B = ({ children }: { children: React.ReactNode }) => <>{children}</>

function TBtn({
  label, onClick, disabled, active, children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  active?: boolean
  children: React.ReactNode
}) {
  return (
    <button type="button" className={`rte-btn${active ? ' on' : ''}`} title={label} aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}
const Sep = () => <span className="rte-sep" aria-hidden />

function RichSurface({
  initialHtml, ph, onChange, surfaceRef,
}: {
  initialHtml: string
  ph: string
  onChange: (html: string) => void
  /** Ref ke permukaan editable — dipakai modal untuk menyisipkan kerangka tanpa query dokumen
   *  (querySelector('.rte-surface') bisa menangkap pratinjau inline yang memakai class sama). */
  surfaceRef?: React.RefObject<HTMLDivElement | null>
}) {
  const ref = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busyImg, setBusyImg] = useState(false)
  const [stat, setStat] = useState({ words: 0, kb: 0 })
  const setRef = (n: HTMLDivElement | null) => {
    ref.current = n
    if (surfaceRef) surfaceRef.current = n
  }

  const recount = useCallback(() => {
    const html = ref.current?.innerHTML || ''
    const words = htmlToPlain(html).split(/\s+/).filter(Boolean).length
    setStat({ words, kb: Math.round(html.length / 1024) })
    onChange(sanitizeHtml(html))
  }, [onChange])

  useEffect(() => {
    if (ref.current) {
      ref.current.innerHTML = initialHtml || ''
      recount()
      ref.current.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const exec = (cmd: string, val?: string) => {
    ref.current?.focus()
    document.execCommand('styleWithCSS', false, 'false')
    document.execCommand(cmd, false, val)
    recount()
  }

  const insertAtCaret = (html: string) => {
    ref.current?.focus()
    document.execCommand('insertHTML', false, html)
    recount()
  }

  const addLink = () => {
    const url = window.prompt('Tempel tautan (URL) untuk hyperlink:', 'https://')
    if (!url || url === 'https://') return
    const safe = /^https?:\/\//i.test(url) ? url : `https://${url}`
    exec('createLink', safe)
    ref.current?.querySelectorAll('a:not([target])').forEach((a) => {
      a.setAttribute('target', '_blank')
      a.setAttribute('rel', 'noopener noreferrer')
    })
    recount()
  }

  const addImageUrl = () => {
    const url = window.prompt('Tempel URL gambar (http…):', 'https://')
    if (!url || url === 'https://') return
    const safe = /^https?:\/\//i.test(url) ? url : `https://${url}`
    insertAtCaret(`<img src="${safe}" alt="Gambar narasi" />`)
  }

  const addImageFile = async (f: File | undefined) => {
    if (!f) return
    setBusyImg(true)
    try {
      const data = await compressImage(f)
      ref.current?.focus()
      insertAtCaret(`<img src="${data}" alt="Gambar narasi" />`)
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Gagal memproses gambar')
    } finally {
      setBusyImg(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <>
      <div className="rte-toolbar" role="toolbar" aria-label="Pemformatan narasi">
        <TBtn label="Tebal (Ctrl+B)" onClick={() => exec('bold')}><Bold /></TBtn>
        <TBtn label="Miring (Ctrl+I)" onClick={() => exec('italic')}><Italic /></TBtn>
        <TBtn label="Garis bawah (Ctrl+U)" onClick={() => exec('underline')}><Underline /></TBtn>
        <TBtn label="Coret" onClick={() => exec('strikeThrough')}><Strikethrough /></TBtn>
        <Sep />
        <TBtn label="Judul bagian (H2)" onClick={() => exec('formatBlock', '<h2>')}><Heading2 /></TBtn>
        <TBtn label="Sub-judul (H3)" onClick={() => exec('formatBlock', '<h3>')}><Heading3 /></TBtn>
        <TBtn label="Paragraf" onClick={() => exec('formatBlock', '<p>')}><B>P</B></TBtn>
        <Sep />
        <TBtn label="Daftar poin" onClick={() => exec('insertUnorderedList')}><List /></TBtn>
        <TBtn label="Daftar bernomor" onClick={() => exec('insertOrderedList')}><ListOrdered /></TBtn>
        <Sep />
        <TBtn label="Rata kiri" onClick={() => exec('justifyLeft')}><AlignLeft /></TBtn>
        <TBtn label="Rata tengah" onClick={() => exec('justifyCenter')}><AlignCenter /></TBtn>
        <TBtn label="Rata kanan" onClick={() => exec('justifyRight')}><AlignRight /></TBtn>
        <TBtn label="Rata kanan-kiri (justify)" onClick={() => exec('justifyFull')}><AlignJustify /></TBtn>
        <Sep />
        <TBtn label="Sisipkan hyperlink" onClick={addLink}><Link2 /></TBtn>
        <TBtn label="Lepas hyperlink" onClick={() => exec('unlink')}><Link2Off /></TBtn>
        <TBtn label="Sisipkan gambar dari URL" onClick={addImageUrl}><ImageIcon /></TBtn>
        <TBtn label="Unggah gambar (dikompres otomatis)" onClick={() => fileRef.current?.click()} disabled={busyImg}>
          {busyImg ? <Loader2 className="animate-spin" /> : <Upload />}
        </TBtn>
        <Sep />
        <TBtn label="Urungkan (Ctrl+Z)" onClick={() => exec('undo')}><Undo2 /></TBtn>
        <TBtn label="Ulangi (Ctrl+Y)" onClick={() => exec('redo')}><Redo2 /></TBtn>
        <TBtn label="Hapus format" onClick={() => exec('removeFormat')}><Eraser /></TBtn>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => addImageFile(e.target.files?.[0])} />
      </div>
      <div className="rte-body">
        <div
          ref={setRef}
          className="rte-surface"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Isi narasi"
          data-ph={ph}
          onInput={recount}
          onBlur={recount}
        />
      </div>
      <div className="rte-foot">
        <span className="stat">
          <b>{stat.words}</b> kata · <b>{stat.kb}</b> KB
        </span>
        <span className={`stat${stat.kb > LIMIT_KB - 30 ? ' warn' : ''}`}>
          {stat.kb > LIMIT_KB - 30 ? `Mendekati batas ${LIMIT_KB} KB — kecilkan/urutkan gambar` : `Batas aman ± ${LIMIT_KB} KB (termasuk gambar)`}
        </span>
        <span className="push">
          <TBtn label="Panduan singkat" onClick={() => window.alert('Panduan singkat:\n• Blok teks lalu klik ikon format (tebal, miring, daftar, perataan/justify).\n• Sisipkan hyperlink lewat ikon rantai — pilih teks dulu bila ada.\n• Gambar: unggah dari komputer (otomatis dikompres) atau dari URL.\n• Klik ikon P untuk kembali ke paragraf normal.')}>
            <B>?</B>
          </TBtn>
        </span>
      </div>
    </>
  )
}

/**
 * Sisipkan HTML ke permukaan editor.
 * - range: posisi/seleksi yang disimpan (kursor terakhir di editor); tanpa range → di akhir teks.
 * - semua: ganti seluruh isi (tetap lewat execCommand agar bisa Ctrl+Z).
 * Jaga-jaga lintas-browser: bila execCommand menyisipkan HTML sebagai teks mentah / tidak masuk,
 * batalkan lalu tempel langsung sebagai node DOM.
 */
function sisipkanHtml(el: HTMLDivElement, html: string, range: Range | null, semua = false) {
  el.focus()
  const sel = window.getSelection()
  const r = document.createRange()
  if (semua) r.selectNodeContents(el)
  else if (range && el.contains(range.commonAncestorContainer)) {
    r.setStart(range.startContainer, range.startOffset)
    r.setEnd(range.endContainer, range.endOffset)
  } else {
    r.selectNodeContents(el)
    r.collapse(false)
  }
  sel?.removeAllRanges()
  sel?.addRange(r)
  const before = el.innerHTML
  document.execCommand('insertHTML', false, html)
  const rawText = /&lt;(p|ul|ol|h2|h3)\b/.test(el.innerHTML) && !/&lt;(p|ul|ol|h2|h3)\b/.test(before)
  if (rawText || el.innerHTML === before) {
    if (rawText) document.execCommand('undo')
    const tpl = document.createElement('template')
    tpl.innerHTML = html
    if (semua) el.innerHTML = ''
    else if (range && el.contains(range.commonAncestorContainer)) {
      r.deleteContents()
      r.insertNode(tpl.content)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    el.appendChild(tpl.content)
  }
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

/** Editor layar penuh (mode zoom besar) untuk narasi satu indikator. */
export function RichEditorModal({
  open, kode, nama, initialHtml, kerangka, onClose, onSave,
}: {
  open: boolean
  kode: string
  nama: string
  initialHtml: string
  kerangka: string
  onClose: () => void
  onSave: (html: string) => void
}) {
  const htmlRef = useRef('')
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const rangeRef = useRef<Range | null>(null)
  const [key, setKey] = useState(0)
  const [aiOpen, setAiOpen] = useState(false)

  useEffect(() => {
    if (open) setAiOpen(typeof window !== 'undefined' && window.innerWidth >= 1100)
  }, [open])

  // Simpan posisi kursor/seleksi terakhir DI DALAM editor (klik panel AI memindahkan fokus).
  useEffect(() => {
    if (!open) return
    const h = () => {
      const el = surfaceRef.current
      const sel = window.getSelection()
      if (el && sel && sel.rangeCount && el.contains(sel.anchorNode)) rangeRef.current = sel.getRangeAt(0).cloneRange()
    }
    document.addEventListener('selectionchange', h)
    return () => document.removeEventListener('selectionchange', h)
  }, [open])

  useEffect(() => {
    if (open) {
      htmlRef.current = ''
      setKey((k) => k + 1)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !window.confirm('Tutup editor? Perubahan yang belum disimpan akan hilang.')) return
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', h)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', h)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  const init = htmlRef.current || plainToHtml(initialHtml)
  const insertKerangka = () => {
    // Ref langsung ke permukaan editor modal — JANGAN document.querySelector('.rte-surface'):
    // pratinjau narasi di halaman memakai class sama dan muncul lebih dulu di dokumen.
    const el = surfaceRef.current
    if (el) sisipkanHtml(el, plainToHtml(kerangka), rangeRef.current)
  }

  const ambilAi = () => {
    const el = surfaceRef.current
    const r = rangeRef.current
    const pilihan = el && r && !r.collapsed && el.contains(r.commonAncestorContainer) ? r.toString().trim() : ''
    return { html: el ? el.innerHTML : htmlRef.current, pilihan }
  }
  const terapkanAi = (mode: TerapkanMode, html: string) => {
    const el = surfaceRef.current
    if (!el) return
    let r = rangeRef.current
    if (mode === 'kursor' && r) {
      r = r.cloneRange()
      r.collapse(false) // sisipkan setelah seleksi, jangan menimpanya
    }
    sisipkanHtml(el, html, mode === 'ganti' ? null : r, mode === 'ganti')
  }

  // Portal ke body: modal tetap fullscreen relatif viewport walau ada animasi transform pada leluhur.
  return createPortal(
    <div className="rte-modal" role="dialog" aria-modal="true" aria-label={`Editor narasi butir ${kode}`}>
      <div className={`rte-win${aiOpen ? ' with-ai' : ''}`}>
        <div className="rte-head">
          <div className="t">
            <b>Narasi Butir {kode}</b>
            <span>{nama}</span>
          </div>
          <button
            type="button"
            className={`ai-toggle${aiOpen ? ' on' : ''}`}
            aria-pressed={aiOpen}
            title="Asisten AI (NVIDIA NIM): draf, perbaikan bahasa, telaah, dan baca gambar"
            onClick={() => setAiOpen((v) => !v)}
          >
            <Sparkles /> Asisten AI
          </button>
          <button type="button" className="rte-btn" aria-label="Tutup" title="Tutup (Esc)" onClick={() => { if (window.confirm('Tutup editor? Perubahan yang belum disimpan akan hilang.')) onClose() }}>
            <X />
          </button>
        </div>
        <div className="rte-main">
        <div className="rte-col">
        <RichSurface
          key={key}
          surfaceRef={surfaceRef}
          initialHtml={init}
          ph="Tulis narasi di sini — gunakan toolbar untuk format, hyperlink, dan gambar. Klik “Sisipkan kerangka” di bawah untuk memuat kerangka paragraf narasi LED butir ini."
          onChange={(html) => (htmlRef.current = html)}
        />
        </div>
        {aiOpen && <AiPanel kode={kode} ambil={ambilAi} terapkan={terapkanAi} onClose={() => setAiOpen(false)} />}
        </div>
        <div className="rte-foot" style={{ borderTop: '1px solid var(--line)' }}>
          <button type="button" className="btn ghost" onClick={insertKerangka}>
            Sisipkan kerangka jawaban butir {kode}
          </button>
          <span className="push">
            <button type="button" className="btn" onClick={() => { if (window.confirm('Tutup editor? Perubahan yang belum disimpan akan hilang.')) onClose() }}>
              Batal
            </button>
            <button type="button" className="btn pri" onClick={() => onSave(sanitizeHtml(htmlRef.current))}>
              Simpan ke borang
            </button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Pratinjau inline narasi + tombol buka editor besar. */
export function RichPreview({
  value, kode, nama, kerangka, canEdit, onChange,
}: {
  value: string
  kode: string
  nama: string
  kerangka: string
  canEdit: boolean
  onChange: (html: string) => void
}) {
  const [open, setOpen] = useState(false)
  const html = value ? sanitizeHtml(value) : ''
  const plain = html ? htmlToPlain(html) : ''
  return (
    <>
      <div className={`rte-preview rte-surface${plain ? '' : ' is-empty'}`}>
        {plain ? <span dangerouslySetInnerHTML={{ __html: html }} /> : 'Belum ada narasi. Klik "Edit narasi (mode besar)" untuk mulai menulis — lengkap dengan format, hyperlink, dan gambar.'}
      </div>
      {canEdit && (
        <div className="rte-actions">
          <button type="button" className="btn pri" onClick={() => setOpen(true)}>
            <Maximize2 /> Edit narasi (mode besar)
          </button>
        </div>
      )}
      <RichEditorModal
        open={open}
        kode={kode}
        nama={nama}
        initialHtml={value}
        kerangka={kerangka}
        onClose={() => setOpen(false)}
        onSave={(html2) => {
          setOpen(false)
          onChange(html2)
        }}
      />
    </>
  )
}

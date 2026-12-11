'use client'

/**
 * Panel "Asisten AI" di editor narasi mode besar (NVIDIA NIM lewat /api/ai).
 * Modalitas:
 *  - Teks (model bahasa): buat draf, lanjutkan, perbaiki bahasa, ringkas, kembangkan, telaah vs syarat Unggul, perintah bebas.
 *  - Gambar (model visi-bahasa): baca grafik/tabel/foto dokumen di narasi atau unggahan → paragraf interpretasi.
 * Hasil tidak pernah langsung menimpa narasi: pengguna memilih sisipkan / ganti pilihan / ganti seluruh.
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  BookOpenCheck, Check, ClipboardCopy, FilePenLine, ImagePlus, Loader2, PenLine, RefreshCw, Send, Shrink,
  Sparkles, Square, Trash2, Wand2, X, Expand, ScanEye,
} from 'lucide-react'
import { gambarDiNarasi, mdToHtml, mintaAi, siapkanGambar, type AiAksi } from '@/lib/ai-narasi'
import { htmlToPlain } from './rich-editor'

export type TerapkanMode = 'kursor' | 'pilihan' | 'ganti'

const AKSI_TEKS: { aksi: AiAksi; label: string; ket: string; icon: React.ReactNode }[] = [
  { aksi: 'draf', label: 'Buat draf', ket: 'Draf lengkap dari kerangka + pertanyaan butir', icon: <FilePenLine /> },
  { aksi: 'lanjutkan', label: 'Lanjutkan', ket: 'Teruskan tulisan dari bagian akhir', icon: <PenLine /> },
  { aksi: 'perbaiki', label: 'Perbaiki bahasa', ket: 'EYD, tata kalimat, diksi akademik', icon: <Wand2 /> },
  { aksi: 'ringkas', label: 'Ringkas', ket: 'Padatkan tanpa membuang fakta', icon: <Shrink /> },
  { aksi: 'kembangkan', label: 'Kembangkan', ket: 'Lebih analitis: PPEPP & dampak', icon: <Expand /> },
  { aksi: 'telaah', label: 'Telaah ala asesor', ket: 'Cek terhadap syarat Unggul & kunci', icon: <BookOpenCheck /> },
]

const NAMA_AKSI: Record<AiAksi, string> = {
  draf: 'Draf narasi', lanjutkan: 'Lanjutan narasi', perbaiki: 'Perbaikan bahasa', ringkas: 'Ringkasan',
  kembangkan: 'Pengembangan', telaah: 'Telaah asesor', gambar: 'Interpretasi gambar', bebas: 'Perintah bebas',
}

export function AiPanel({
  kode, ambil, terapkan, onClose,
}: {
  kode: string
  /** HTML narasi saat ini + teks yang sedang dipilih di editor (bila ada). */
  ambil: () => { html: string; pilihan: string }
  terapkan: (mode: TerapkanMode, html: string) => void
  onClose: () => void
}) {
  const [instruksi, setInstruksi] = useState('')
  const [busy, setBusy] = useState<AiAksi | null>(null)
  const [hasil, setHasil] = useState('')
  const [info, setInfo] = useState<{ aksi: AiAksi; model: string; pilihan: boolean } | null>(null)
  const [err, setErr] = useState('')
  const [pilihanLen, setPilihanLen] = useState(0)
  const [gNarasi, setGNarasi] = useState<string[]>([])
  const [gUnggah, setGUnggah] = useState<string[]>([])
  const [gDipilih, setGDipilih] = useState<string[]>([])
  const [salin, setSalin] = useState(false)
  const [pakaiData, setPakaiData] = useState(true)
  const abortRef = useRef<AbortController | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const muatGambar = () => setGNarasi(gambarDiNarasi(ambil().html))
  useEffect(() => {
    muatGambar()
    const t = window.setInterval(() => setPilihanLen(ambil().pilihan.length), 400)
    return () => {
      window.clearInterval(t)
      abortRef.current?.abort()
    }
  }, [])

  const semuaGambar = [...gNarasi, ...gUnggah]
  const toggleG = (g: string) =>
    setGDipilih((s) => (s.includes(g) ? s.filter((x) => x !== g) : s.length >= 3 ? s : [...s, g]))

  const jalan = async (aksi: AiAksi) => {
    if (busy) return
    const { html, pilihan } = ambil()
    const teks = htmlToPlain(html)
    if (aksi === 'gambar' && !gDipilih.length) {
      setErr('Pilih 1–3 gambar dulu (klik gambarnya).')
      return
    }
    if (aksi === 'bebas' && !instruksi.trim()) {
      setErr('Tulis perintah di kotak instruksi dulu.')
      return
    }
    if (aksi === 'draf' && teks.trim().length > 200 && !window.confirm('Narasi sudah berisi. AI akan membuat draf baru memakai isi yang ada sebagai bahan — narasi Anda tidak diubah sampai Anda menekan Sisipkan/Ganti. Lanjutkan?')) return
    setErr('')
    setHasil('')
    setSalin(false)
    setBusy(aksi)
    setInfo({ aksi, model: '', pilihan: !!pilihan })
    const ac = new AbortController()
    abortRef.current = ac
    try {
      let gambar: string[] | undefined
      if (aksi === 'gambar') gambar = await Promise.all(gDipilih.map((g) => siapkanGambar(g)))
      const r = await mintaAi(
        { kode, aksi, teks, pilihan: pilihan || undefined, instruksi: instruksi.trim() || undefined, gambar, pakai_data: pakaiData },
        (s) => setHasil(s),
        ac.signal,
      )
      setHasil(r.teks)
      setInfo({ aksi, model: r.model, pilihan: !!pilihan })
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') setErr('Dihentikan.')
      else setErr(e instanceof Error ? e.message : 'Gagal menghubungi AI')
    } finally {
      setBusy(null)
      abortRef.current = null
    }
  }

  const unggah = async (files: FileList | null) => {
    if (!files?.length) return
    const baru: string[] = []
    for (const f of Array.from(files).slice(0, 3)) {
      if (!f.type.startsWith('image/')) continue
      try {
        baru.push(await siapkanGambar(f))
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Gambar gagal diproses')
      }
    }
    setGUnggah((s) => [...s, ...baru].slice(-6))
    setGDipilih((s) => [...s, ...baru].slice(0, 3))
    if (fileRef.current) fileRef.current.value = ''
  }

  const htmlHasil = hasil ? mdToHtml(hasil) : ''
  const pakai = (mode: TerapkanMode) => {
    if (!htmlHasil) return
    if (mode === 'ganti' && !window.confirm('Ganti SELURUH narasi dengan hasil AI? (Bisa dibatalkan dengan Ctrl+Z atau tombol Batal tanpa menyimpan.)')) return
    terapkan(mode, htmlHasil)
  }
  const salinHasil = async () => {
    try {
      await navigator.clipboard.writeText(hasil)
      setSalin(true)
    } catch {
      setErr('Tidak dapat menyalin otomatis — blok teks hasil lalu salin manual.')
    }
  }

  return (
    <aside className="ai-panel" aria-label="Asisten AI">
      <div className="ai-head">
        <Sparkles />
        <div className="t">
          <b>Asisten AI</b>
          <span>NVIDIA NIM · teks &amp; gambar</span>
        </div>
        <button type="button" className="rte-btn" aria-label="Tutup asisten AI" title="Tutup panel" onClick={onClose}>
          <X />
        </button>
      </div>

      <div className="ai-scroll">
        <section className="ai-sec">
          <h4>Tulis &amp; sunting <small>model bahasa</small></h4>
          <p className="ai-note">
            {pilihanLen > 0
              ? `Bekerja pada ${pilihanLen} karakter yang Anda blok di editor.`
              : 'Tips: blok sebagian teks di editor agar AI hanya memproses bagian itu.'}
          </p>
          <label className="ai-konteks">
            <input type="checkbox" checked={pakaiData} onChange={(e) => setPakaiData(e.target.checked)} />
            <span>AI memakai <b>data terbaru aplikasi</b> — profil, narasi butir lain, tabel LKPT, jadwal (selalu isi terkini)</span>
          </label>
          <div className="ai-grid">
            {AKSI_TEKS.map((a) => (
              <button key={a.aksi} type="button" className="ai-act" title={a.ket} disabled={!!busy} onClick={() => jalan(a.aksi)}>
                {busy === a.aksi ? <Loader2 className="animate-spin" /> : a.icon}
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="ai-sec">
          <h4>Baca gambar <small>model visi</small></h4>
          <p className="ai-note">Grafik, tabel, atau foto dokumen → paragraf interpretasi. Pilih maks. 3.</p>
          <div className="ai-thumbs">
            {semuaGambar.map((g, i) => (
              <button
                key={i}
                type="button"
                className={`ai-thumb${gDipilih.includes(g) ? ' on' : ''}`}
                aria-pressed={gDipilih.includes(g)}
                title={i < gNarasi.length ? `Gambar ${i + 1} di narasi` : 'Gambar unggahan'}
                onClick={() => toggleG(g)}
              >
                <img src={g} alt="" />
                {gDipilih.includes(g) && <Check className="ck" />}
              </button>
            ))}
            <button type="button" className="ai-thumb add" title="Unggah gambar untuk dibaca AI" onClick={() => fileRef.current?.click()}>
              <ImagePlus />
            </button>
            <button type="button" className="ai-thumb add" title="Muat ulang gambar dari narasi" onClick={muatGambar}>
              <RefreshCw />
            </button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => unggah(e.target.files)} />
          </div>
          <button type="button" className="ai-act wide vis" disabled={!!busy || !gDipilih.length} onClick={() => jalan('gambar')}>
            {busy === 'gambar' ? <Loader2 className="animate-spin" /> : <ScanEye />}
            <span>Analisis {gDipilih.length || ''} gambar</span>
          </button>
        </section>

        <section className="ai-sec">
          <h4>Instruksi <small>opsional untuk semua tombol</small></h4>
          <textarea
            value={instruksi}
            maxLength={1500}
            rows={3}
            placeholder="Mis.: tekankan capaian 3 tahun terakhir; gaya lebih ringkas; atau perintah bebas lain…"
            onChange={(e) => setInstruksi(e.target.value)}
          />
          <button type="button" className="ai-act wide" disabled={!!busy || !instruksi.trim()} onClick={() => jalan('bebas')}>
            {busy === 'bebas' ? <Loader2 className="animate-spin" /> : <Send />}
            <span>Kirim sebagai perintah bebas</span>
          </button>
        </section>

        {(busy || hasil || err) && (
          <section className="ai-sec ai-out" aria-live="polite">
            <h4>
              {info ? NAMA_AKSI[info.aksi] : 'Hasil'}
              {busy ? <small>menulis…</small> : info?.model ? <small>{info.model.split('/').pop()}</small> : null}
            </h4>
            {err && <p className="ai-err">{err}</p>}
            {(htmlHasil || busy) && (
              <div className="rte-surface ai-hasil" dangerouslySetInnerHTML={{ __html: htmlHasil || '<p>…</p>' }} />
            )}
            {busy ? (
              <button type="button" className="btn" onClick={() => abortRef.current?.abort()}>
                <Square /> Hentikan
              </button>
            ) : htmlHasil ? (
              <>
                <div className="ai-apply">
                  <button type="button" className="btn pri" onClick={() => pakai('kursor')}>Sisipkan di kursor</button>
                  {info?.pilihan && (
                    <button type="button" className="btn pri" onClick={() => pakai('pilihan')}>Ganti teks terpilih</button>
                  )}
                  <button type="button" className="btn" onClick={() => pakai('ganti')}>Ganti seluruh narasi</button>
                  <button type="button" className="btn ghost" onClick={salinHasil}>
                    {salin ? <Check /> : <ClipboardCopy />} {salin ? 'Tersalin' : 'Salin'}
                  </button>
                  <button type="button" className="btn ghost" onClick={() => { setHasil(''); setInfo(null); setErr('') }}>
                    <Trash2 /> Buang
                  </button>
                </div>
                <p className="ai-note">
                  Periksa ulang sebelum menyimpan: AI bisa keliru. Ganti setiap <mark>[isi: …]</mark> dengan data asli UNITA.
                </p>
              </>
            ) : null}
          </section>
        )}
      </div>
    </aside>
  )
}

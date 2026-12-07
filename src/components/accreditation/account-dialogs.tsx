'use client'

/**
 * Dialog akun bersama: Modal (overlay gaya .deny), CredBox (kredensial
 * ditampilkan sekali + salin), dan ChangePasswordDialog (ubah sandi sendiri).
 */
import React, { useEffect, useState } from 'react'
import { Check, Copy, KeyRound, Loader2, X } from 'lucide-react'
import { useStore } from './store'

/** Overlay modal sederhana meniru popup larangan (.deny + kartu putih). */
export function Modal({
  title,
  onClose,
  children,
  width,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
  width?: number
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <div
      className="deny"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="um-card" style={width ? { width: `min(${width}px, 100%)` } : undefined}>
        <div className="um-head">
          <h3>{title}</h3>
          <button type="button" className="icon" aria-label="Tutup dialog" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Kotak kredensial hasil generate — hanya tampil sekali, tombol salin. */
export function CredBox({ username, password }: { username: string; password: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    const teks = `Username: ${username}\nKata sandi: ${password}`
    try {
      await navigator.clipboard.writeText(teks)
    } catch {
      // Clipboard API tidak tersedia (mis. HTTP) — fallback textarea.
      const ta = document.createElement('textarea')
      ta.value = teks
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="um-cred">
      <span className="um-note">
        <b>Akun berhasil dibuat/diperbarui.</b> Kata sandi hanya ditampilkan sekali — salin dan teruskan ke pemilik
        akun sekarang.
      </span>
      <div className="um-cred-row">
        <span>Username</span>
        <code>{username}</code>
      </div>
      <div className="um-cred-row">
        <span>Kata sandi</span>
        <code>{password}</code>
      </div>
      <button type="button" className="btn pri" onClick={copy}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copied ? 'Tersalin ✓' : 'Salin kredensial'}
      </button>
    </div>
  )
}

/** Dialog ubah kata sandi sendiri — tersedia untuk semua pengguna. */
export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const { showToast } = useStore()
  const [lama, setLama] = useState('')
  const [baru, setBaru] = useState('')
  const [ulangi, setUlangi] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (baru.length < 8) {
      setErr('Kata sandi baru minimal 8 karakter')
      return
    }
    if (baru !== ulangi) {
      setErr('Ulangi kata sandi tidak sama')
      return
    }
    setBusy(true)
    try {
      const r = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lama, baru }),
      })
      const j = await r.json()
      if (j.ok) {
        showToast('Kata sandi berhasil diubah ✓')
        onClose()
        return
      }
      setErr(j.error || 'Gagal mengubah kata sandi')
    } catch {
      setErr('Koneksi gagal — coba lagi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Ubah kata sandi" onClose={onClose} width={420}>
      <form className="um-form" onSubmit={submit}>
        <label className="field">
          <span>Kata sandi saat ini</span>
          <input type="password" autoComplete="current-password" value={lama} onChange={e => setLama(e.target.value)} required />
        </label>
        <label className="field">
          <span>Kata sandi baru</span>
          <input type="password" autoComplete="new-password" value={baru} onChange={e => setBaru(e.target.value)} required />
          <small>Minimal 8 karakter. Hindari sandi yang sama dengan akun lain.</small>
        </label>
        <label className="field">
          <span>Ulangi kata sandi baru</span>
          <input type="password" autoComplete="new-password" value={ulangi} onChange={e => setUlangi(e.target.value)} required />
        </label>
        <div className="lg-err" role="alert">
          {err}
        </div>
        <button className="btn pri" type="submit" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          {busy ? 'Menyimpan…' : 'Simpan kata sandi'}
        </button>
      </form>
    </Modal>
  )
}

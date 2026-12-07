'use client'

/**
 * Tab Pengguna (khusus admin): daftar akun, tambah akun baru dengan kata sandi
 * otomatis, ubah peran/kriteria/label, reset sandi, nonaktifkan, dan hapus.
 * Semua aksi menulis AuditLog di server — komponen ini hanya memanggil API.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, Plus, ShieldQuestion, UserRoundCog } from 'lucide-react'
import { useStore } from './store'
import { Modal, CredBox } from './account-dialogs'
import { KRITERIA_LIST } from '@/lib/accreditation'

interface UserRow {
  id: string
  username: string
  label: string
  role: string
  kriteria: string
  aktif: boolean
  createdAt: string
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const fmtTanggal = (iso?: string) => {
  const d = iso ? new Date(iso) : null
  if (!d || isNaN(+d)) return '—'
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`
}

/** Usulan username dari nama tampilan: "K.1 Budaya Mutu" → "k1_budaya_mutu". */
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24)
    .replace(/_+$/g, '')

type Dialog =
  | { kind: 'add' }
  | { kind: 'edit'; u: UserRow }
  | { kind: 'reset'; u: UserRow }
  | { kind: 'del'; u: UserRow }
  | { kind: 'cred'; username: string; password: string; baru: boolean }
  | null

export function UsersTab() {
  const { showToast } = useStore()
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [dlg, setDlg] = useState<Dialog>(null)
  const [busyUser, setBusyUser] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetch('/api/users', { cache: 'no-store' })
      const j = await r.json()
      if (j.ok) {
        setUsers(j.users as UserRow[])
        setErr('')
      } else {
        setErr(j.error || 'Gagal memuat daftar akun')
      }
    } catch {
      setErr('Koneksi gagal — coba lagi')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const toggleAktif = async (u: UserRow) => {
    setBusyUser(u.id)
    try {
      const r = await fetch(`/api/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aktif: !u.aktif }),
      })
      const j = await r.json()
      if (j.ok) {
        showToast(u.aktif ? `Akun ${u.username} dinonaktifkan` : `Akun ${u.username} diaktifkan ✓`)
        await load()
      } else {
        showToast(j.error || 'Gagal mengubah status akun')
      }
    } finally {
      setBusyUser(null)
    }
  }

  const total = users.length
  const aktif = useMemo(() => users.filter(u => u.aktif).length, [users])
  const admin = useMemo(() => users.filter(u => u.role === 'admin').length, [users])

  return (
    <article className="formcard" aria-labelledby="um-title">
      <div className="fhead" style={{ ['--kc' as string]: 'var(--accent)' }}>
        <span className="code">Manajemen akun · {total} akun · {aktif} aktif · {admin} admin</span>
        <h2 id="um-title">Pengguna &amp; Peran</h2>
        <div className="tags">
          <span className="pill ok">Aktif: {aktif}</span>
          <span className="pill sp">Admin: {admin}</span>
          <span className="pill lock">Semua aksi tercatat di audit log</span>
        </div>
      </div>
      <div className="um-bar">
        <p className="um-sub">
          Buat akun tim, tetapkan peran dan kriteria tanggung jawab, reset kata sandi, nonaktifkan, atau hapus akun.
          Kata sandi yang dibuat sistem hanya ditampilkan sekali.
        </p>
        <button className="btn pri" onClick={() => setDlg({ kind: 'add' })}>
          <Plus className="h-4 w-4" /> Tambah pengguna
        </button>
      </div>

      {err && (
        <div className="um-body-err" role="alert">
          {err}
        </div>
      )}

      <div className="tw">
        <table style={{ minWidth: 820 }}>
          <thead>
            <tr>
              <th style={{ minWidth: 200 }}>Pengguna</th>
              <th>Peran</th>
              <th>Tanggung Jawab</th>
              <th>Status</th>
              <th>Terdaftar</th>
              <th style={{ minWidth: 300 }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 28 }}>
                  <Loader2 className="h-4 w-4 animate-spin" style={{ display: 'inline-block' }} /> Memuat akun…
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--muted)' }}>
                  Belum ada akun — klik “Tambah pengguna”.
                </td>
              </tr>
            ) : (
              users.map(u => (
                <tr key={u.id} className={!u.aktif ? 'um-off' : undefined}>
                  <td className="um-user">
                    <b>{u.username}</b>
                    <span>{u.label}</span>
                  </td>
                  <td>
                    <span className={`pill ${u.role === 'admin' ? 'sp' : 'na'}`}>{u.role === 'admin' ? 'Admin' : 'Pengguna'}</span>
                  </td>
                  <td>{u.role === 'admin' ? 'Semua kriteria' : u.kriteria || '—'}</td>
                  <td>
                    <span className={`pill ${u.aktif ? 'ok' : 'bad'}`}>{u.aktif ? 'Aktif' : 'Nonaktif'}</span>
                  </td>
                  <td>{fmtTanggal(u.createdAt)}</td>
                  <td>
                    <div className="um-act">
                      <button className="btn" onClick={() => setDlg({ kind: 'edit', u })} title="Ubah peran / kriteria / label">
                        <UserRoundCog className="h-3.5 w-3.5" /> Ubah
                      </button>
                      <button className="btn" onClick={() => setDlg({ kind: 'reset', u })} title="Buat kata sandi baru">
                        <ShieldQuestion className="h-3.5 w-3.5" /> Reset sandi
                      </button>
                      {u.aktif && (
                        <button className="btn" disabled={busyUser === u.id} onClick={() => toggleAktif(u)}>
                          Nonaktifkan
                        </button>
                      )}
                      {!u.aktif && (
                        <button className="btn" disabled={busyUser === u.id} onClick={() => toggleAktif(u)}>
                          Aktifkan
                        </button>
                      )}
                      <button className="btn danger" onClick={() => setDlg({ kind: 'del', u })}>
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {dlg?.kind === 'add' && (
        <AddEditDialog
          onClose={() => setDlg(null)}
          onCred={(username, password) => setDlg({ kind: 'cred', username, password, baru: true })}
          onSaved={() => load()}
        />
      )}
      {dlg?.kind === 'edit' && (
        <AddEditDialog
          u={dlg.u}
          onClose={() => setDlg(null)}
          onSaved={async () => {
            setDlg(null)
            await load()
          }}
        />
      )}
      {dlg?.kind === 'reset' && <ResetDialog u={dlg.u} onClose={() => setDlg(null)} onCred={(username, password) => setDlg({ kind: 'cred', username, password, baru: false })} />}
      {dlg?.kind === 'del' && (
        <DeleteDialog
          u={dlg.u}
          onClose={() => setDlg(null)}
          onDeleted={async () => {
            setDlg(null)
            showToast(`Akun ${dlg.u.username} dihapus`)
            await load()
          }}
        />
      )}
      {dlg?.kind === 'cred' && <Modal title="Kredensial akun" onClose={() => setDlg(null)} width={480}>
        <CredBox username={dlg.username} password={dlg.password} />
        <button className="btn" onClick={() => setDlg(null)}>
          Tutup
        </button>
      </Modal>}
    </article>
  )
}

/** Form tambah/ubah akun. Saat tambah: sandi otomatis (default) atau sandi pilihan admin. */
function AddEditDialog({
  u,
  onClose,
  onSaved,
  onCred,
}: {
  u?: UserRow
  onClose: () => void
  onSaved: () => void | Promise<void>
  onCred?: (username: string, password: string) => void
}) {
  const baru = !u
  const [label, setLabel] = useState(u?.label || '')
  const [username, setUsername] = useState(u?.username || '')
  const [usernameTouched, setUsernameTouched] = useState(!!u)
  const [role, setRole] = useState<'admin' | 'user'>(u?.role === 'admin' ? 'admin' : 'user')
  const [kriteria, setKriteria] = useState(u?.kriteria || KRITERIA_LIST[0])
  const [autoPass, setAutoPass] = useState(true)
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const setLabelAuto = (v: string) => {
    setLabel(v)
    if (!usernameTouched) setUsername(slug(v))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (baru && !/^[a-z0-9_]{3,32}$/.test(username)) {
      setErr('Username 3–32 karakter: huruf kecil, angka, garis bawah')
      return
    }
    if (!autoPass && password.length < 8) {
      setErr('Kata sandi minimal 8 karakter')
      return
    }
    setBusy(true)
    try {
      const body = baru
        ? { username, label, role, kriteria: role === 'admin' ? '' : kriteria, ...(autoPass ? {} : { password }) }
        : { label, role, kriteria: role === 'admin' ? '' : kriteria }
      const r = await fetch(baru ? '/api/users' : `/api/users/${u!.id}`, {
        method: baru ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const j = await r.json()
      if (j.ok) {
        if (baru && j.password) {
          await onSaved()
          onCred?.(j.user.username, j.password)
        } else {
          await onSaved()
        }
        return
      }
      setErr(j.error || 'Gagal menyimpan akun')
    } catch {
      setErr('Koneksi gagal — coba lagi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={baru ? 'Tambah pengguna' : `Ubah akun ${u!.username}`} onClose={onClose} width={520}>
      <form className="um-form" onSubmit={submit}>
        <label className="field">
          <span>Nama tampilan (label peran)</span>
          <input
            type="text"
            value={label}
            onChange={e => setLabelAuto(e.target.value)}
            placeholder="mis. K.5 Kepuasan Pembelajar — PIC bukti"
            required
            minLength={3}
          />
          {baru && <small>Contoh: “K.1 Budaya Mutu”, “Verifikator LKPT”.</small>}
        </label>
        {baru && (
          <label className="field">
            <span>Username</span>
            <input
              type="text"
              autoCapitalize="off"
              spellCheck={false}
              value={username}
              onChange={e => {
                setUsernameTouched(true)
                setUsername(e.target.value.toLowerCase())
              }}
              required
            />
            <small>Huruf kecil, angka, dan garis bawah — dipakai untuk masuk.</small>
          </label>
        )}
        <div className="um-duo">
          <label className="field">
            <span>Peran</span>
            <select value={role} onChange={e => setRole(e.target.value as 'admin' | 'user')}>
              <option value="user">Pengguna — isi kriteria tanggung jawabnya</option>
              <option value="admin">Admin — akses penuh + manajemen akun</option>
            </select>
          </label>
          {role === 'user' && (
            <label className="field">
              <span>Kriteria tanggung jawab</span>
              <select value={kriteria} onChange={e => setKriteria(e.target.value)}>
                {KRITERIA_LIST.map(k => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {baru && (
          <>
            <label className="um-check">
              <input type="checkbox" checked={autoPass} onChange={e => setAutoPass(e.target.checked)} />
              <span>Buat kata sandi otomatis (disarankan)</span>
            </label>
            {!autoPass && (
              <label className="field">
                <span>Kata sandi pilihan</span>
                <input type="text" autoComplete="off" value={password} onChange={e => setPassword(e.target.value)} required />
                <small>Minimal 8 karakter — akan di-hash bcrypt, tidak disimpan plaintext.</small>
              </label>
            )}
          </>
        )}
        <div className="lg-err" role="alert">
          {err}
        </div>
        <div className="um-foot">
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button className="btn pri" type="submit" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {baru ? 'Buat akun' : 'Simpan perubahan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Konfirmasi reset sandi → PATCH resetPassword → tampilkan CredBox sekali. */
function ResetDialog({
  u,
  onClose,
  onCred,
}: {
  u: UserRow
  onClose: () => void
  onCred: (username: string, password: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      const r = await fetch(`/api/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetPassword: true }),
      })
      const j = await r.json()
      if (j.ok && j.password) {
        onCred(u.username, j.password)
        return
      }
      setErr(j.error || 'Gagal mereset kata sandi')
    } catch {
      setErr('Koneksi gagal — coba lagi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Reset sandi ${u.username}`} onClose={onClose} width={440}>
      <p className="um-note">
        Kata sandi lama <b>{u.username}</b> akan diganti dengan sandi baru yang dibuat otomatis. Sandi lama langsung
        tidak berlaku; sesi yang sedang berjalan tetap aktif sampai habis waktu sesinya.
      </p>
      <div className="lg-err" role="alert">
        {err}
      </div>
      <div className="um-foot">
        <button type="button" className="btn" onClick={onClose}>
          Batal
        </button>
        <button type="button" className="btn pri" onClick={submit} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Buat sandi baru
        </button>
      </div>
    </Modal>
  )
}

/** Konfirmasi hapus akun. */
function DeleteDialog({ u, onClose, onDeleted }: { u: UserRow; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      const r = await fetch(`/api/users/${u.id}`, { method: 'DELETE' })
      const j = await r.json()
      if (j.ok) {
        onDeleted()
        return
      }
      setErr(j.error || 'Gagal menghapus akun')
    } catch {
      setErr('Koneksi gagal — coba lagi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Hapus akun ${u.username}`} onClose={onClose} width={440}>
      <p className="um-note">
        Akun <b>{u.username}</b> ({u.label}) akan dihapus permanen. Riwayat isian tetap tersimpan dengan nama akun yang
        lama. Lanjutkan hanya jika akun ini memang sudah tidak dipakai.
      </p>
      <div className="lg-err" role="alert">
        {err}
      </div>
      <div className="um-foot">
        <button type="button" className="btn" onClick={onClose}>
          Batal
        </button>
        <button type="button" className="btn danger" onClick={submit} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Hapus akun
        </button>
      </div>
    </Modal>
  )
}

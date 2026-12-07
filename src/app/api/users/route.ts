import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { getSessionUser, generatePassword } from '@/lib/auth'
import { db } from '@/lib/db'
import { KRITERIA_LIST } from '@/lib/accreditation'

/**
 * Manajemen akun (admin saja):
 * GET  — daftar seluruh akun.
 * POST — buat akun baru; kata sandi dibuat otomatis bila tidak dikirim,
 *        hanya ditampilkan SEKALI pada respons (tidak pernah disimpan plaintext).
 */

async function guardAdmin() {
  const user = await getSessionUser()
  if (!user) return { err: NextResponse.json({ ok: false, error: 'Belum masuk' }, { status: 401 }) }
  if (user.role !== 'admin') return { err: NextResponse.json({ ok: false, error: 'Hanya admin' }, { status: 403 }) }
  return { user }
}

const KRITERIA = KRITERIA_LIST

export async function GET() {
  const g = await guardAdmin()
  if (g.err) return g.err
  const rows = await db.user.findMany({
    select: { id: true, username: true, label: true, role: true, kriteria: true, aktif: true, createdAt: true },
    orderBy: { username: 'asc' },
  })
  // Admin ditampilkan lebih dulu.
  const users = [...rows].sort((a, b) => (a.role === 'admin' ? 0 : 1) - (b.role === 'admin' ? 0 : 1))
  return NextResponse.json({ ok: true, users })
}

const CreateBody = z.object({
  username: z.string().min(3).max(32).regex(/^[a-z0-9_]+$/, 'Username hanya huruf kecil, angka, dan garis bawah'),
  label: z.string().trim().min(3).max(80),
  role: z.enum(['admin', 'user']),
  kriteria: z.string().max(64).optional().default(''),
  password: z.string().min(8).max(64).optional(),
})

export async function POST(req: NextRequest) {
  const g = await guardAdmin()
  if (g.err) return g.err
  const admin = g.user!

  const parsed = CreateBody.safeParse(await req.json())
  if (!parsed.success) {
    const pesan = parsed.error.issues[0]?.message || 'Format tidak valid'
    return NextResponse.json({ ok: false, error: pesan }, { status: 400 })
  }
  const { username, label, role, kriteria } = parsed.data

  // Role "user" wajib memilih satu kriteria; admin bebas (akses penuh).
  if (role === 'user' && !KRITERIA.includes(kriteria)) {
    return NextResponse.json({ ok: false, error: 'Pilih kriteria tanggung jawab untuk akun pengguna' }, { status: 400 })
  }
  const exists = await db.user.findUnique({ where: { username } })
  if (exists) return NextResponse.json({ ok: false, error: `Username "${username}" sudah dipakai` }, { status: 409 })

  const password = parsed.data.password ?? generatePassword()
  const passwordHash = await bcrypt.hash(password, 10)
  const created = await db.user.create({
    data: { username, passwordHash, role, kriteria: role === 'admin' ? '' : kriteria, label },
  })
  await db.auditLog.create({
    data: { username: admin.username, action: 'save', path: `users/${username}`, detail: 'Buat akun baru' },
  })
  return NextResponse.json({
    ok: true,
    user: { id: created.id, username: created.username, label: created.label, role: created.role, kriteria: created.kriteria, aktif: created.aktif },
    // Sandi hanya dikembalikan di sini — admin menyimpan/meneruskannya ke pemilik akun.
    password,
  })
}

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { getSessionUser, generatePassword } from '@/lib/auth'
import { db } from '@/lib/db'
import { KRITERIA_LIST } from '@/lib/accreditation'

/**
 * Ubah / hapus satu akun (admin saja):
 * PATCH  — ganti peran, kriteria, label, aktifkan/nonaktifkan, atau reset sandi.
 * DELETE — hapus akun.
 * Perlindungan: tidak boleh menonaktifkan/menurunkan/menghapus admin terakhir
 * (termasuk akun sendiri), sehingga aplikasi tidak pernah kehilangan akses admin.
 */

const KRITERIA = KRITERIA_LIST

async function guardAdmin() {
  const user = await getSessionUser()
  if (!user) return { err: NextResponse.json({ ok: false, error: 'Belum masuk' }, { status: 401 }) }
  if (user.role !== 'admin') return { err: NextResponse.json({ ok: false, error: 'Hanya admin' }, { status: 403 }) }
  return { user }
}

async function hitungAdminLain(excludeId: string): Promise<number> {
  return db.user.count({ where: { role: 'admin', aktif: true, id: { not: excludeId } } })
}

const PatchBody = z
  .object({
    label: z.string().trim().min(3).max(80),
    role: z.enum(['admin', 'user']),
    kriteria: z.string().max(64),
    aktif: z.boolean(),
    resetPassword: z.boolean(),
  })
  .partial()

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const g = await guardAdmin()
  if (g.err) return g.err
  const admin = g.user!
  const { id } = await ctx.params

  const parsed = PatchBody.safeParse(await req.json())
  if (!parsed.success) {
    const pesan = parsed.error.issues[0]?.message || 'Format tidak valid'
    return NextResponse.json({ ok: false, error: pesan }, { status: 400 })
  }
  const target = await db.user.findUnique({ where: { id } })
  if (!target) return NextResponse.json({ ok: false, error: 'Akun tidak ditemukan' }, { status: 404 })

  const patch: {
    label?: string
    role?: string
    kriteria?: string
    aktif?: boolean
    passwordHash?: string
  } = {}

  // Peran & kriteria
  if (parsed.data.role !== undefined || parsed.data.kriteria !== undefined) {
    const role = parsed.data.role ?? target.role
    const kriteria = parsed.data.kriteria ?? target.kriteria
    if (role === 'user' && !KRITERIA.includes(kriteria)) {
      return NextResponse.json({ ok: false, error: 'Pilih kriteria tanggung jawab untuk akun pengguna' }, { status: 400 })
    }
    patch.role = role
    patch.kriteria = role === 'admin' ? '' : kriteria
  }
  // Menurunkan admin terakhir → tolak.
  if (target.role === 'admin' && patch.role === 'user' && (await hitungAdminLain(target.id)) === 0) {
    return NextResponse.json({ ok: false, error: 'Minimal harus ada satu admin selain akun ini' }, { status: 409 })
  }

  // Label
  if (parsed.data.label !== undefined) patch.label = parsed.data.label

  // Aktif/nonaktif
  if (parsed.data.aktif !== undefined) {
    if (!parsed.data.aktif) {
      if (target.id === admin.id) {
        return NextResponse.json({ ok: false, error: 'Tidak dapat menonaktifkan akun sendiri' }, { status: 400 })
      }
      if (target.role === 'admin' && (await hitungAdminLain(target.id)) === 0) {
        return NextResponse.json({ ok: false, error: 'Minimal harus ada satu admin aktif' }, { status: 409 })
      }
    }
    patch.aktif = parsed.data.aktif
  }

  // Reset sandi → sandi baru acak, hanya ditampilkan sekali.
  let password: string | undefined
  if (parsed.data.resetPassword) {
    password = generatePassword()
    patch.passwordHash = await bcrypt.hash(password, 10)
  }

  const updated = await db.user.update({ where: { id }, data: patch })
  await db.auditLog.create({
    data: {
      username: admin.username,
      action: 'save',
      path: `users/${updated.username}`,
      detail: parsed.data.resetPassword
        ? 'Reset kata sandi'
        : `Ubah akun (${Object.keys(patch).filter(k => k !== 'passwordHash').join(', ')})`,
    },
  })
  return NextResponse.json({
    ok: true,
    user: { id: updated.id, username: updated.username, label: updated.label, role: updated.role, kriteria: updated.kriteria, aktif: updated.aktif },
    ...(password ? { password } : {}),
  })
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const g = await guardAdmin()
  if (g.err) return g.err
  const admin = g.user!
  const { id } = await ctx.params

  const target = await db.user.findUnique({ where: { id } })
  if (!target) return NextResponse.json({ ok: false, error: 'Akun tidak ditemukan' }, { status: 404 })
  if (target.id === admin.id) {
    return NextResponse.json({ ok: false, error: 'Tidak dapat menghapus akun sendiri' }, { status: 400 })
  }
  if (target.role === 'admin' && (await hitungAdminLain(target.id)) === 0) {
    return NextResponse.json({ ok: false, error: 'Minimal harus ada satu admin' }, { status: 409 })
  }

  await db.user.delete({ where: { id } })
  await db.auditLog.create({
    data: { username: admin.username, action: 'delete', path: `users/${target.username}`, detail: 'Hapus akun' },
  })
  return NextResponse.json({ ok: true })
}

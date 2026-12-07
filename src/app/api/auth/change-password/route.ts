import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { getSessionUser } from '@/lib/auth'
import { db } from '@/lib/db'

/**
 * Ubah kata sandi sendiri — tersedia untuk SEMUA pengguna yang sedang masuk.
 * Wajib memasukkan kata sandi lama yang benar; sesi saat ini tetap berlaku.
 */
const Body = z.object({
  lama: z.string().min(1).max(256),
  baru: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(64),
})

export async function POST(req: NextRequest) {
  const sesi = await getSessionUser()
  if (!sesi) return NextResponse.json({ ok: false, error: 'Belum masuk' }, { status: 401 })

  const parsed = Body.safeParse(await req.json())
  if (!parsed.success) {
    const pesan = parsed.error.issues[0]?.message || 'Format tidak valid'
    return NextResponse.json({ ok: false, error: pesan }, { status: 400 })
  }
  const { lama, baru } = parsed.data

  const user = await db.user.findUnique({ where: { username: sesi.username } })
  if (!user) return NextResponse.json({ ok: false, error: 'Belum masuk' }, { status: 401 })

  if (!(await bcrypt.compare(lama, user.passwordHash))) {
    await db.auditLog.create({
      data: { username: user.username, action: 'denied', path: 'change-password', detail: 'Kata sandi lama salah' },
    })
    return NextResponse.json({ ok: false, error: 'Kata sandi lama salah' }, { status: 400 })
  }
  if (lama === baru) {
    return NextResponse.json({ ok: false, error: 'Kata sandi baru harus berbeda dari yang lama' }, { status: 400 })
  }

  const passwordHash = await bcrypt.hash(baru, 10)
  await db.user.update({ where: { id: user.id }, data: { passwordHash } })
  await db.auditLog.create({
    data: { username: user.username, action: 'save', path: 'change-password', detail: 'Ubah kata sandi sendiri' },
  })
  return NextResponse.json({ ok: true })
}

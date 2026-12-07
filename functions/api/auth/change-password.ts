/**
 * POST /api/auth/change-password — ubah kata sandi sendiri (semua pengguna).
 * Wajib kata sandi lama yang benar; sesi saat ini tetap berlaku.
 * Sisi Pages Functions (D1) — logika identik src/app/api/auth/change-password/route.ts.
 */
import bcrypt from 'bcryptjs'
import { audit, ensureUserSchema, getSessionUser, JERR, json, type FCtx } from '../_lib'

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  try {
    const sesi = await getSessionUser(ctx)
    if (!sesi) return JERR('Belum masuk', 401)
    await ensureUserSchema(ctx)

    const body = (await ctx.request.json().catch(() => null)) as { lama?: unknown; baru?: unknown } | null
    const lama = typeof body?.lama === 'string' ? body.lama : ''
    const baru = typeof body?.baru === 'string' ? body.baru : ''
    if (!lama || lama.length > 256 || !baru) return JERR('Format tidak valid', 400)
    if (baru.length < 8) return JERR('Kata sandi baru minimal 8 karakter', 400)
    if (baru.length > 64) return JERR('Kata sandi baru maksimal 64 karakter', 400)

    const u = await ctx.env.DB.prepare('SELECT id, username, passwordHash FROM "User" WHERE username = ?')
      .bind(sesi.username)
      .first<{ id: string; username: string; passwordHash: string }>()
    if (!u) return JERR('Belum masuk', 401)

    if (!(await bcrypt.compare(lama, u.passwordHash))) {
      await audit(ctx, u.username, 'denied', 'change-password', 'Kata sandi lama salah')
      return JERR('Kata sandi lama salah', 400)
    }
    if (lama === baru) {
      return JERR('Kata sandi baru harus berbeda dari yang lama', 400)
    }

    const passwordHash = await bcrypt.hash(baru, 10)
    await ctx.env.DB.prepare('UPDATE "User" SET passwordHash = ?, updatedAt = ? WHERE id = ?')
      .bind(passwordHash, new Date().toISOString(), u.id)
      .run()
    await audit(ctx, u.username, 'save', 'change-password', 'Ubah kata sandi sendiri')
    return json({ ok: true })
  } catch {
    return JERR('Kesalahan server', 500)
  }
}

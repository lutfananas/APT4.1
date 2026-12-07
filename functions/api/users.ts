/**
 * GET  /api/users — daftar akun (admin saja).
 * POST /api/users — buat akun baru (admin saja); kata sandi dibuat otomatis
 *                   bila tidak dikirim, hanya ditampilkan SEKALI di respons.
 * Sisi Pages Functions (D1) — logika identik src/app/api/users/route.ts.
 */
import bcrypt from 'bcryptjs'
import { audit, ensureUserSchema, generatePassword, getSessionUser, JERR, json, KRITERIA, type FCtx } from './_lib'

const U_RE = /^[a-z0-9_]{3,32}$/

export async function onRequestGet(ctx: FCtx): Promise<Response> {
  try {
    const admin = await getSessionUser(ctx)
    if (!admin) return JERR('Belum masuk', 401)
    if (admin.role !== 'admin') return JERR('Hanya admin', 403)
    await ensureUserSchema(ctx)

    const res = await ctx.env.DB.prepare(
      `SELECT id, username, label, role, kriteria, COALESCE(aktif, 1) AS aktif, createdAt
       FROM "User" ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, username ASC`,
    ).all<{ id: string; username: string; label: string; role: string; kriteria: string; aktif: number; createdAt: string }>()
    const users = (res.results || []).map(u => ({ ...u, aktif: u.aktif !== 0 }))
    return json({ ok: true, users })
  } catch {
    return JERR('Kesalahan server', 500)
  }
}

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  try {
    const admin = await getSessionUser(ctx)
    if (!admin) return JERR('Belum masuk', 401)
    if (admin.role !== 'admin') return JERR('Hanya admin', 403)
    await ensureUserSchema(ctx)

    const body = (await ctx.request.json().catch(() => null)) as Record<string, unknown> | null
    const username = typeof body?.username === 'string' ? body.username.trim() : ''
    const label = typeof body?.label === 'string' ? body.label.trim() : ''
    const role = body?.role
    const kriteria = typeof body?.kriteria === 'string' ? body.kriteria : ''
    const password = typeof body?.password === 'string' ? body.password : ''

    if (!U_RE.test(username)) return JERR('Username 3–32 karakter: huruf kecil, angka, garis bawah', 400)
    if (label.length < 3 || label.length > 80) return JERR('Nama tampilan wajib 3–80 karakter', 400)
    if (role !== 'admin' && role !== 'user') return JERR('Peran tidak valid', 400)
    if (role === 'user' && !KRITERIA.includes(kriteria)) {
      return JERR('Pilih kriteria tanggung jawab untuk akun pengguna', 400)
    }
    if (password && (password.length < 8 || password.length > 64)) {
      return JERR('Kata sandi minimal 8 karakter', 400)
    }

    const dup = await ctx.env.DB.prepare('SELECT id FROM "User" WHERE username = ?').bind(username).first()
    if (dup) return JERR(`Username "${username}" sudah dipakai`, 409)

    const sandi = password || generatePassword()
    const passwordHash = await bcrypt.hash(sandi, 10)
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    await ctx.env.DB.prepare(
      `INSERT INTO "User" (id, username, passwordHash, role, kriteria, label, aktif, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    )
      .bind(id, username, passwordHash, role, role === 'admin' ? '' : kriteria, label, now, now)
      .run()
    await audit(ctx, admin.username, 'save', `users/${username}`, 'Buat akun baru')

    // Sandi hanya dikembalikan di sini — admin meneruskannya ke pemilik akun.
    return json({
      ok: true,
      user: { id, username, label, role, kriteria: role === 'admin' ? '' : kriteria, aktif: true },
      password: sandi,
    })
  } catch {
    return JERR('Kesalahan server', 500)
  }
}

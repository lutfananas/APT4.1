/** POST /api/auth/login — verifikasi kredensial (bcrypt) + cookie sesi. */
import bcrypt from 'bcryptjs'
import { audit, createSessionResponse, getSecret, JERR, json, type FCtx } from '../_lib'

const U_RE = /^[a-z0-9_]{1,64}$/i

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  try {
    const secret = getSecret(ctx.env)
    if (!secret) return JERR('Secret sesi belum diatur di server', 500)

    const body = (await ctx.request.json().catch(() => null)) as { username?: unknown; password?: unknown } | null
    const username = typeof body?.username === 'string' ? body.username : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!username || !U_RE.test(username) || !password || password.length > 256) {
      return JERR('Format tidak valid', 400)
    }

    const u = await ctx.env.DB.prepare(
      'SELECT id, username, passwordHash, role, kriteria, label FROM "User" WHERE username = ?',
    )
      .bind(username.toLowerCase())
      .first<{ id: string; username: string; passwordHash: string; role: string; kriteria: string; label: string }>()

    // Pesan error seragam — tidak membocorkan keberadaan akun.
    const match = u ? await bcrypt.compare(password, u.passwordHash) : false
    if (!u || !match) {
      await audit(ctx, username || '?', 'denied', 'login', 'Kredensial salah')
      return JERR('Username atau kata sandi salah', 401)
    }

    await audit(ctx, u.username, 'login', 'login', 'Login berhasil')
    return createSessionResponse(u, secret)
  } catch {
    return JERR('Kesalahan server', 500)
  }
}

export async function onRequestGet(): Promise<Response> {
  return json({ ok: false, error: 'Metode tidak didukung' }, 405)
}

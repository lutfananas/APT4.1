/** GET /api/auth/me — identitas pengguna sesi aktif. */
import { getSessionUser, json, type FCtx } from '../_lib'

export async function onRequestGet(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return json({ ok: false, user: null }, 401)
  return json({ ok: true, user })
}

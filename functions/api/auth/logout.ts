/** POST /api/auth/logout — hapus cookie sesi + catat audit. */
import { audit, CLEAR_COOKIE, getSessionUser, json, type FCtx } from '../_lib'

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  try {
    const user = await getSessionUser(ctx)
    if (user) await audit(ctx, user.username, 'logout', 'logout', 'Keluar').catch(() => {})
  } catch {
    /* tetap kirim ok */
  }
  return json({ ok: true }, 200, { 'Set-Cookie': CLEAR_COOKIE })
}

/** POST/DELETE /api/jadwal — tambah & hapus tahap jadwal (admin saja). */
import { audit, getSessionUser, JERR, json, type FCtx } from './_lib'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/
const STATUS = new Set(['Rencana', 'Berjalan', 'Selesai'])

/** Tambah tahap jadwal baru (admin saja). */
export async function onRequestPost(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)
  if (user.role !== 'admin') return JERR('Hanya admin', 403)

  const body = (await ctx.request.json().catch(() => null)) as {
    tahap?: unknown
    mulai?: unknown
    selesai?: unknown
    status?: unknown
  } | null
  const tahap = typeof body?.tahap === 'string' ? body.tahap : ''
  const mulai = typeof body?.mulai === 'string' ? body.mulai : ''
  const selesai = typeof body?.selesai === 'string' ? body.selesai : ''
  const status = typeof body?.status === 'string' ? body.status : ''
  if (!tahap || tahap.length > 200 || (mulai && !DATE_RE.test(mulai)) || (selesai && !DATE_RE.test(selesai)) || !STATUS.has(status)) {
    return JERR('Format tidak valid', 400)
  }

  const id = 'j' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  const now = new Date().toISOString()
  await ctx.env.DB.prepare(
    'INSERT INTO "Entry" (id, category, itemKey, data, updatedBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), 'jadwal', id, JSON.stringify({ tahap, mulai, selesai, status }), user.username, now, now)
    .run()
  await audit(ctx, user.username, 'save', `jadwal/${id}`, 'Tambah tahap')
  return json({ ok: true, id })
}

/** Hapus tahap jadwal (admin saja). */
export async function onRequestDelete(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)
  if (user.role !== 'admin') return JERR('Hanya admin', 403)

  const body = (await ctx.request.json().catch(() => null)) as { itemKey?: unknown } | null
  const itemKey = typeof body?.itemKey === 'string' ? body.itemKey : ''
  if (!KEY_RE.test(itemKey)) return JERR('Format tidak valid', 400)

  await ctx.env.DB.prepare('DELETE FROM "Entry" WHERE category = ? AND itemKey = ?').bind('jadwal', itemKey).run()
  await audit(ctx, user.username, 'delete', `jadwal/${itemKey}`, 'Hapus tahap')
  return json({ ok: true })
}

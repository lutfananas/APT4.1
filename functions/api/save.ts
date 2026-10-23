/**
 * POST /api/save — simpan satu entri isian ke D1.
 * Izin DIVERIFIKASI DI SERVER (tidak percaya klaim klien).
 */
import { audit, canWrite, getSessionUser, JERR, json, sanitizePayload, type FCtx } from './_lib'

const CATS = new Set(['isian', 'lkpt', 'naskah', 'profil', 'jadwal'])
const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)

  const body = (await ctx.request.json().catch(() => null)) as {
    category?: unknown
    itemKey?: unknown
    data?: unknown
  } | null
  const category = typeof body?.category === 'string' ? body.category : ''
  const itemKey = typeof body?.itemKey === 'string' ? body.itemKey : ''
  if (!CATS.has(category) || !KEY_RE.test(itemKey)) return JERR('Format tidak valid', 400)

  if (!canWrite(user, category, itemKey)) {
    await audit(ctx, user.username, 'denied', `${category}/${itemKey}`, 'Tanpa izin tulis')
    return JERR('Anda tidak memiliki izin menulis pada bagian ini', 403)
  }

  const jsonStr = sanitizePayload(body?.data)
  if (jsonStr === null) return JERR('Payload tidak valid atau terlalu besar', 400)

  const now = new Date().toISOString()
  await ctx.env.DB.prepare(
    'INSERT INTO "Entry" (id, category, itemKey, data, updatedBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?) ' +
      'ON CONFLICT(category, itemKey) DO UPDATE SET data = excluded.data, updatedBy = excluded.updatedBy, updatedAt = excluded.updatedAt',
  )
    .bind(crypto.randomUUID(), category, itemKey, jsonStr, user.username, now, now)
    .run()
  await audit(ctx, user.username, 'save', `${category}/${itemKey}`, '')
  return json({ ok: true, updatedAt: now, updatedBy: user.username })
}

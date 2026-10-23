/** GET /api/state — muat seluruh isian dari D1 (hanya pengguna ber sesi). */
import { getSessionUser, JERR, json, type FCtx } from './_lib'

export async function onRequestGet(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)

  const { results } = await ctx.env.DB.prepare(
    'SELECT category, itemKey, data, updatedBy, updatedAt FROM "Entry"',
  ).all<{ category: string; itemKey: string; data: string; updatedBy: string; updatedAt: string }>()

  const data: Record<string, Record<string, unknown>> = {}
  for (const r of results || []) {
    try {
      ;(data[r.category] ||= {})[r.itemKey] = {
        ...(JSON.parse(r.data) as object),
        diubah_pada: r.updatedAt,
        diubah_oleh: r.updatedBy,
      }
    } catch {
      /* lewati baris rusak */
    }
  }
  return json({ ok: true, data })
}

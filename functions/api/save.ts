/**
 * POST /api/save — simpan satu entri isian ke D1.
 * Izin DIVERIFIKASI DI SERVER (tidak percaya klaim klien).
 */
import { audit, canWrite, getSessionUser, JERR, json, sanitizePayload, type FCtx } from './_lib'
import { driveIdAny, isDriveUrl, isUnderOfficialRoot, type GCred } from './_gdrive'

/** URL bukti (array `bukti` tingkat atas) dari payload isian/LKPT. */
function buktiUrls(data: unknown): string[] {
  const b = (data as { bukti?: unknown } | null)?.bukti
  if (!Array.isArray(b)) return []
  return b.map(x => (x && typeof (x as { url?: unknown }).url === 'string' ? (x as { url: string }).url.trim() : '')).filter(Boolean)
}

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

  // Bukti berlink Drive wajib berada di Drive resmi aplikasi (unggah lewat tombol Unggah).
  // Hanya URL BARU yang dicek (yang sudah tersimpan sebelumnya tidak diganggu); admin dikecualikan.
  if ((category === 'isian' || category === 'lkpt') && user.role !== 'admin') {
    const prev = await ctx.env.DB.prepare('SELECT data FROM "Entry" WHERE category = ? AND itemKey = ?')
      .bind(category, itemKey)
      .first<{ data: string }>()
    let lama = new Set<string>()
    try {
      lama = new Set(buktiUrls(prev ? JSON.parse(prev.data) : null))
    } catch {
      /* data lama rusak: anggap kosong */
    }
    const baru = buktiUrls(body?.data).filter(u => isDriveUrl(u) && !lama.has(u))
    for (const u of baru) {
      const id = driveIdAny(u)
      let ok = false
      try {
        ok = !!id && (await isUnderOfficialRoot(ctx.env as unknown as GCred, id))
      } catch {
        return JERR('Tautan Drive belum dapat diverifikasi (layanan Google sedang bermasalah) — coba lagi', 502)
      }
      if (!ok) {
        await audit(ctx, user.username, 'denied', `${category}/${itemKey}`, `Tautan Drive di luar Drive resmi: ${u.slice(0, 200)}`)
        return JERR(
          'Tautan Google Drive pribadi tidak diterima. Gunakan tombol Unggah agar file tersimpan di Drive resmi APT UNITA.',
          400,
        )
      }
    }
  }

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

/**
 * Alat pembaruan token Google Drive (HANYA admin).
 *
 * Refresh token GOOGLE_REFRESH_TOKEN dapat kedaluwarsa/dicabut (mis. OAuth app masih
 * berstatus "Testing" — Google mematikan refresh token testing tiap 7 hari). Endpoint ini
 * memandu admin membuat refresh token BARU tanpa menyentuh rahasia di browser:
 *
 *   GET  /api/gdrive-auth           → { client_id, authorize_url } — tautan persetujuan Google.
 *   GET  /api/gdrive-auth/callback  → halaman menampilkan ?code=… untuk disalin (publik, tanpa rahasia).
 *   POST /api/gdrive-auth { code }  → tukar kode → refresh_token BARU (ditampilkan SEKALI).
 *
 * Setelah itu admin memperbarui secret (GitHub Actions → deploy otomatis memasang ke Pages):
 *   GH_PAT=… python3 scripts/gh_set_secret.py GOOGLE_REFRESH_TOKEN=<baru>
 *
 * Syarat sekali di Google Cloud Console (Credentials → OAuth client):
 *   tambah "Authorized redirect URI": https://aptunita.pages.dev/api/gdrive-auth/callback
 * dan di layar consent: status "In production" (Testing = token mati tiap 7 hari).
 */
import { getSessionUser, JERR, json, type FCtx } from './_lib'

interface GAuthEnv {
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
}

const CALLBACK = 'https://aptunita.pages.dev/api/gdrive-auth/callback'
const SCOPE = 'https://www.googleapis.com/auth/drive'

export async function onRequestGet(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)
  if (user.role !== 'admin') return JERR('Hanya admin', 403)
  const env = ctx.env as unknown as GAuthEnv
  if (!env.GOOGLE_CLIENT_ID) return JERR('GOOGLE_CLIENT_ID belum diatur di server', 503)
  const url =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: CALLBACK,
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: 'consent',
      state: crypto.randomUUID().slice(0, 8),
    }).toString()
  return json({
    ok: true,
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: CALLBACK,
    langkah:
      '1) Google Cloud Console → OAuth client: tambahkan redirect URI di atas. 2) Layar consent: Publish ke "In production". 3) Buka authorize_url, masuk akun Google pemilik Drive resmi, pilih "Lanjutkan", salin kode dari halaman callback. 4) POST kode ke endpoint ini → refresh_token baru. 5) Pasang secret GOOGLE_REFRESH_TOKEN lalu deploy ulang.',
    authorize_url: url,
  })
}

export async function onRequestPost(ctx: FCtx): Promise<Response> {
  const user = await getSessionUser(ctx)
  if (!user) return JERR('Belum masuk', 401)
  if (user.role !== 'admin') return JERR('Hanya admin', 403)
  const env = ctx.env as unknown as GAuthEnv
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return JERR('Kredensial Google belum diatur di server', 503)

  const body = (await ctx.request.json().catch(() => null)) as { code?: unknown } | null
  const code = typeof body?.code === 'string' ? body.code.trim() : ''
  if (!code || code.length > 512) return JERR('Kode otorisasi tidak valid', 400)

  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: CALLBACK,
      grant_type: 'authorization_code',
    }),
  })
  const j = (await r.json().catch(() => ({}))) as { refresh_token?: string; error_description?: string; scope?: string; expires_in?: number }
  if (!r.ok || !j.refresh_token) {
    return json(
      {
        ok: false,
        error: j.error_description || `Tukar kode gagal (${r.status}). Kode hanya berlaku sekali dan ±10 menit; ulangi otorisasi.`,
      },
      400,
    )
  }
  return json({ ok: true, refresh_token: j.refresh_token, scope: j.scope || '', expires_in: j.expires_in })
}

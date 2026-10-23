/**
 * Utilitas bersama Cloudflare Pages Functions (runtime Workers).
 * Memakai Web API + bcryptjs (pure JS) — tanpa modul Node, tanpa alias path.
 * Sesi: cookie httpOnly bertanda tangan HMAC-SHA256 (format identik src/lib/auth.ts).
 */
import raw from '../../src/data/accreditation.json'

// ---------- tipe ringan runtime Workers ----------
export interface D1Stmt<T = Record<string, unknown>> {
  first<T2 = T>(): Promise<T2 | null>
  all<T2 = T>(): Promise<{ results?: T2[]; success: boolean; meta?: Record<string, unknown> }>
  run(): Promise<{ success: boolean; meta?: Record<string, unknown> }>
}
export interface D1DB {
  prepare(query: string): D1Stmt
}
export interface FEnv {
  DB: D1DB
  SESSION_SECRET?: string
}
export interface FCtx {
  request: Request
  env: FEnv
}

// ---------- respons JSON ----------
export function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(headers || {}) },
  })
}
export const JERR = (msg: string, status: number) => json({ ok: false, error: msg }, status)

// ---------- sesi ----------
const COOKIE = 'aptunita_session'
const TTL_MS = 1000 * 60 * 60 * 12 // 12 jam
const enc = new TextEncoder()

function b64urlFromBytes(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function bytesFromB64url(s: string): Uint8Array {
  let t = s.replace(/-/g, '+').replace(/_/g, '/')
  while (t.length % 4) t += '='
  const bin = atob(t)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function hmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload))
  return b64urlFromBytes(sig)
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

export function getSecret(env: FEnv): string | null {
  const s = env.SESSION_SECRET
  return s && s.length >= 32 ? s : null
}

async function makeToken(username: string, secret: string): Promise<string> {
  const p = b64urlFromBytes(enc.encode(JSON.stringify({ u: username, exp: Date.now() + TTL_MS })))
  return `${p}.${await hmac(p, secret)}`
}

export async function verifyToken(token: string | undefined, secret: string): Promise<string | null> {
  if (!token) return null
  const dot = token.lastIndexOf('.')
  if (dot <= 0) return null
  const payload = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const expect = await hmac(payload, secret)
  if (!timingSafeEqual(sig, expect)) return null
  try {
    const { u, exp } = JSON.parse(new TextDecoder().decode(bytesFromB64url(payload))) as { u?: unknown; exp?: unknown }
    if (typeof u !== 'string' || typeof exp !== 'number' || Date.now() > exp) return null
    return u
  } catch {
    return null
  }
}

export interface SessionUser {
  id: string
  username: string
  role: string
  kriteria: string
  label: string
}

/** Ambil user sesi saat ini dari cookie (verifikasi DB setiap kali). */
export async function getSessionUser(ctx: FCtx): Promise<SessionUser | null> {
  const secret = getSecret(ctx.env)
  if (!secret) return null
  const cookie = ctx.request.headers.get('Cookie') || ''
  const m = cookie.match(/(?:^|;\s*)aptunita_session=([^;]+)/)
  const username = await verifyToken(m ? decodeURIComponent(m[1]) : undefined, secret)
  if (!username) return null
  const u = await ctx.env.DB.prepare('SELECT id, username, role, kriteria, label FROM "User" WHERE username = ?')
    .bind(username)
    .first<SessionUser>()
  return u || null
}

function sessionCookie(token: string): string {
  return `${COOKIE}=${token}; Path=/; Max-Age=${TTL_MS / 1000}; HttpOnly; SameSite=Lax; Secure`
}
export const CLEAR_COOKIE = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`

/** Buat respons login sukses + cookie sesi. */
export async function createSessionResponse(user: SessionUser, secret: string): Promise<Response> {
  const token = await makeToken(user.username, secret)
  return json(
    { ok: true, user: { username: user.username, role: user.role, kriteria: user.kriteria, label: user.label } },
    200,
    { 'Set-Cookie': sessionCookie(token) },
  )
}

// ---------- audit ----------
export async function audit(ctx: FCtx, username: string, action: string, path: string, detail: string): Promise<void> {
  await ctx.env.DB.prepare('INSERT INTO "AuditLog" (id, username, action, path, detail, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), username, action, path, detail, new Date().toISOString())
    .run()
}

// ---------- izin & sanitasi (logika identik src/lib/accreditation.ts) ----------
const INS = (raw as { INS: { kode: string; kriteria: string }[] }).INS
const NK_KR = (raw as { NK_KR: Record<string, string> }).NK_KR

export function canWrite(acc: { username: string; role: string; kriteria: string }, category: string, itemKey: string): boolean {
  if (acc.role === 'admin') return true
  if (category === 'lkpt') return true // LKPT kolaboratif antar kriteria
  if (category === 'isian') {
    const it = INS.find(x => x.kode === itemKey)
    return !!it && it.kriteria === acc.kriteria
  }
  if (category === 'naskah') return NK_KR[itemKey] === acc.kriteria
  return false // profil & jadwal: hanya admin
}

/** Validasi payload JSON (maks 200 KB) untuk mencegah abuse. */
export function sanitizePayload(data: unknown): string | null {
  if (data === null || data === undefined || typeof data !== 'object') return null
  try {
    const jsonStr = JSON.stringify(data)
    if (jsonStr.length > 200_000) return null
    JSON.parse(jsonStr) // round-trip valid
    return jsonStr
  } catch {
    return null
  }
}

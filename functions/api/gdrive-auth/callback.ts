/**
 * GET /api/gdrive-auth/callback — halaman penerima kode otorisasi Google.
 * Publik (hanya menampilkan kode yang dikirim Google ke URL sendiri), tanpa rahasia.
 * Admin menyalin kode lalu POST ke /api/gdrive-auth untuk menukarnya menjadi refresh token.
 */
import { type FCtx } from '../_lib'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

export async function onRequestGet(ctx: FCtx): Promise<Response> {
  const u = new URL(ctx.request.url)
  const code = (u.searchParams.get('code') || '').trim()
  const err = (u.searchParams.get('error') || '').trim()
  const isi = err
    ? `<p class="err">Google menolak: <b>${esc(err)}</b>. Ulangi otorisasi dan pilih "Lanjutkan"/"Allow".</p>`
    : code
      ? `<p>Kode otorisasi diterima. <b>Salin kode di bawah</b>, lalu kirimkan ke asisten / admin untuk ditukar menjadi refresh token (kode berlaku ±10 menit, sekali pakai):</p>
        <pre id="kode">${esc(code)}</pre>
        <button onclick="navigator.clipboard.writeText(document.getElementById('kode').textContent).then(()=>this.textContent='Tersalin')">Salin kode</button>`
      : `<p>Halaman callback token Google Drive. Buka <b>/api/gdrive-auth</b> (sebagai admin) untuk memulai otorisasi.</p>`
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>APT UNITA — Kode Otorisasi Google</title>
<style>
  body{font-family:system-ui,sans-serif;background:#f5f3ff;margin:0;display:grid;place-items:center;min-height:100vh;padding:16px}
  main{background:#fff;border-radius:12px;box-shadow:0 6px 24px rgba(60,40,140,.12);max-width:560px;padding:28px}
  h1{font-size:19px;margin:0 0 10px;color:#3730a3}
  pre{background:#f1f5f9;padding:12px;border-radius:8px;word-break:break-all;white-space:pre-wrap;font-size:13px}
  button{padding:8px 14px;border:0;border-radius:8px;background:#4f46e5;color:#fff;font-weight:600;cursor:pointer}
  .err{color:#b91c1c}
  small{color:#64748b}
</style></head><body><main>
<h1>APT UNITA — Otorisasi Google Drive</h1>
${isi}
<p><small>Halaman ini hanya menampilkan kode otorisasi. Rahasia klien tetap di server aplikasi.</small></p>
</main></body></html>`
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
}

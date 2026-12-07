/**
 * PATCH  /api/users/[id] — ubah label/peran/kriteria, aktifkan/nonaktifkan,
 *                          atau reset kata sandi (admin saja).
 * DELETE /api/users/[id] — hapus akun (admin saja).
 * Perlindungan: tidak boleh menonaktifkan/menurunkan/menghapus admin terakhir
 * (termasuk akun sendiri). Logika identik src/app/api/users/[id]/route.ts.
 */
import bcrypt from 'bcryptjs'
import { audit, ensureUserSchema, generatePassword, getSessionUser, JERR, json, KRITERIA, type FCtx } from '../_lib'

interface Target {
  id: string
  username: string
  label: string
  role: string
  kriteria: string
  aktif: number
}

async function loadTarget(ctx: FCtx, id: string): Promise<Target | null> {
  return ctx.env.DB.prepare(
    'SELECT id, username, label, role, kriteria, COALESCE(aktif, 1) AS aktif FROM "User" WHERE id = ?',
  )
    .bind(id)
    .first<Target>()
}

/** Jumlah admin aktif selain `excludeId`. */
async function adminLain(ctx: FCtx, excludeId: string): Promise<number> {
  const r = await ctx.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM "User" WHERE role = 'admin' AND COALESCE(aktif, 1) != 0 AND id != ?`,
  )
    .bind(excludeId)
    .first<{ n: number }>()
  return r?.n || 0
}

export async function onRequestPatch(ctx: FCtx): Promise<Response> {
  try {
    const admin = await getSessionUser(ctx)
    if (!admin) return JERR('Belum masuk', 401)
    if (admin.role !== 'admin') return JERR('Hanya admin', 403)
    await ensureUserSchema(ctx)

    const id = typeof ctx.params?.id === 'string' ? ctx.params.id : undefined
    if (!id) return JERR('Format tidak valid', 400)
    const target = await loadTarget(ctx, id)
    if (!target) return JERR('Akun tidak ditemukan', 404)

    const body = (await ctx.request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') return JERR('Format tidak valid', 400)
    const label = typeof body.label === 'string' ? body.label : undefined
    const role = typeof body.role === 'string' ? body.role : undefined
    const kriteria = typeof body.kriteria === 'string' ? body.kriteria : undefined
    const aktif = body.aktif
    const resetPassword = body.resetPassword
    if (aktif !== undefined && typeof aktif !== 'boolean') return JERR('Format tidak valid', 400)
    if (resetPassword !== undefined && typeof resetPassword !== 'boolean') return JERR('Format tidak valid', 400)

    // Peran & kriteria
    const roleBaru = role !== undefined ? role : target.role
    const krBaru = kriteria !== undefined ? kriteria : target.kriteria
    if (roleBaru !== 'admin' && roleBaru !== 'user') return JERR('Peran tidak valid', 400)
    if (roleBaru === 'user' && !KRITERIA.includes(krBaru)) {
      return JERR('Pilih kriteria tanggung jawab untuk akun pengguna', 400)
    }
    if (target.role === 'admin' && roleBaru === 'user' && (await adminLain(ctx, target.id)) === 0) {
      return JERR('Minimal harus ada satu admin selain akun ini', 409)
    }

    // Label
    if (label !== undefined && (typeof label !== 'string' || label.trim().length < 3 || label.trim().length > 80)) {
      return JERR('Nama tampilan wajib 3–80 karakter', 400)
    }

    // Aktif/nonaktif
    if (aktif === false) {
      if (target.id === admin.id) return JERR('Tidak dapat menonaktifkan akun sendiri', 400)
      if (target.role === 'admin' && (await adminLain(ctx, target.id)) === 0) {
        return JERR('Minimal harus ada satu admin aktif', 409)
      }
    }

    // Reset sandi → sandi baru acak, hanya ditampilkan sekali.
    let sandi: string | null = null
    if (resetPassword === true) {
      sandi = generatePassword()
    }

    // Susun UPDATE dinamis sesuai perubahan yang diminta.
    const sets: string[] = ['updatedAt = ?']
    const vals: (string | number)[] = [new Date().toISOString()]
    if (label !== undefined) {
      sets.push('label = ?')
      vals.push((label as string).trim())
    }
    if (role !== undefined || kriteria !== undefined) {
      sets.push('role = ?', 'kriteria = ?')
      vals.push(roleBaru, roleBaru === 'admin' ? '' : krBaru)
    }
    if (aktif !== undefined) {
      sets.push('aktif = ?')
      vals.push(aktif ? 1 : 0)
    }
    if (sandi) {
      sets.push('passwordHash = ?')
      vals.push(await bcrypt.hash(sandi, 10))
    }
    vals.push(target.id)

    await ctx.env.DB.prepare(`UPDATE "User" SET ${sets.join(', ')} WHERE id = ?`).bind(...vals).run()
    await audit(
      ctx,
      admin.username,
      'save',
      `users/${target.username}`,
      resetPassword === true
        ? 'Reset kata sandi'
        : `Ubah akun (${Object.keys(body).filter(k => k !== 'resetPassword').join(', ')})`,
    )

    const updated = await loadTarget(ctx, target.id)
    return json({
      ok: true,
      user: {
        id: target.id,
        username: target.username,
        label: updated?.label ?? target.label,
        role: updated?.role ?? roleBaru,
        kriteria: updated?.kriteria ?? target.kriteria,
        aktif: (updated?.aktif ?? 1) !== 0,
      },
      ...(sandi ? { password: sandi } : {}),
    })
  } catch {
    return JERR('Kesalahan server', 500)
  }
}

export async function onRequestDelete(ctx: FCtx): Promise<Response> {
  try {
    const admin = await getSessionUser(ctx)
    if (!admin) return JERR('Belum masuk', 401)
    if (admin.role !== 'admin') return JERR('Hanya admin', 403)
    await ensureUserSchema(ctx)

    const id = typeof ctx.params?.id === 'string' ? ctx.params.id : undefined
    if (!id) return JERR('Format tidak valid', 400)
    const target = await loadTarget(ctx, id)
    if (!target) return JERR('Akun tidak ditemukan', 404)
    if (target.id === admin.id) return JERR('Tidak dapat menghapus akun sendiri', 400)
    if (target.role === 'admin' && (await adminLain(ctx, target.id)) === 0) {
      return JERR('Minimal harus ada satu admin', 409)
    }

    await ctx.env.DB.prepare('DELETE FROM "User" WHERE id = ?').bind(target.id).run()
    await audit(ctx, admin.username, 'delete', `users/${target.username}`, 'Hapus akun')
    return json({ ok: true })
  } catch {
    return JERR('Kesalahan server', 500)
  }
}

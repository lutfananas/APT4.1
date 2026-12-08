/**
 * Reset password akun di DB LOKAL (db/custom.db) ke seed default 'unita2026'.
 * HANYA untuk pengujian sandbox lokal — bukan produksi.
 * Pemakaian: bun scripts/reset_pw_local.mjs [username]
 */
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const username = process.argv[2] || 'ppmunita'
const prisma = new PrismaClient()
try {
  const hash = bcrypt.hashSync('unita2026', 10)
  const u = await prisma.user.update({ where: { username }, data: { passwordHash: hash } })
  console.log('reset ok:', u.username, u.role)
} catch (e) {
  console.error('gagal:', e.message)
  process.exit(1)
} finally {
  await prisma.$disconnect()
}

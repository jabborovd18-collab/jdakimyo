import { checkAdminAuth } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'
import { nazoratAdminDeleteBajar, nazoratAdminGetBajar } from '@/lib/nazorat-test'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  return nazoratAdminGetBajar(request, {
    authTekshir: () => checkAdminAuth(),
    db: prisma,
  })
}

export async function DELETE(request) {
  return nazoratAdminDeleteBajar(request, {
    authTekshir: () => checkAdminAuth(),
    db: prisma,
  })
}

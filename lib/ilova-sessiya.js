// lib/ilova-sessiya.js
// /api/ilova/kurs/* endpointlari uchun yagona sessiya ko'prigi:
// Veb PWA (NextAuth HTTP-only cookie) hamda Android APK (Authorization: Bearer <token>)
// bir xil getAuthUser() manbasidan o'qiladi — ikki joyda auth mantiqi takrorlanmaydi.
import { getAuthUser } from './api-auth'

/**
 * NextAuth getServerSession(authOptions) bilan 100% mos shaklda
 * `{ user: { id, userId, username, role, fullName }, source }` yoki `null` qaytaradi.
 */
export async function ilovaSessiyaOl(request = null) {
  const xavfsizSorov = request && typeof request.headers?.get === 'function' ? request : null
  const user = await getAuthUser(xavfsizSorov)
  if (!user?.id) return null

  return {
    user: {
      id: user.id,
      userId: user.userId,
      username: user.username,
      role: user.role,
      fullName: user.fullName ?? null,
      ...(user.doskaTugaydi ? { doskaTugaydi: user.doskaTugaydi } : {}),
    },
    source: user.source,
  }
}

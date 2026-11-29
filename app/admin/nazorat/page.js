import { checkAdminAuth } from '@/lib/admin-auth'
import { AdminEmpty } from '@/components/admin/AdminUI'
import NazoratBoshqaruvi from './NazoratBoshqaruvi'

export const metadata = {
  title: '1-chorak nazorati — Admin Panel',
  robots: { index: false, follow: false },
}

export default async function NazoratAdminSahifa() {
  const { isSuperAdmin } = await checkAdminAuth()
  if (!isSuperAdmin) {
    return (
      <AdminEmpty
        ikon="qulf"
        title="Ruxsat yo‘q"
        description="1-chorak yakuniy nazorati natijalarini faqat superadmin ko‘rishi mumkin."
      />
    )
  }
  return <NazoratBoshqaruvi />
}

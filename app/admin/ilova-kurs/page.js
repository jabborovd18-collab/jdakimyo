import { checkAdminAuth } from '@/lib/admin-auth'
import { AdminEmpty } from '@/components/admin/AdminUI'
import IlovaKursBoshqaruvi from './IlovaKursBoshqaruvi'

export const metadata = {
  title: 'JDA Kimyo Ilova — Admin Panel',
  robots: { index: false, follow: false },
}

export default async function IlovaKursAdminSahifa() {
  const { isAdmin, huquq } = await checkAdminAuth('kontent')
  if (!isAdmin || !huquq) {
    return (
      <AdminEmpty
        ikon="qulf"
        title="Ruxsat yo‘q"
        description="JDA Kimyo kurs ilovasini boshqarish uchun admin kontent huquqi kerak."
      />
    )
  }
  return <IlovaKursBoshqaruvi />
}

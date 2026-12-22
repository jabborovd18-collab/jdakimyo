import crypto from 'node:crypto'
import { prisma } from '@/lib/prisma'

const toifa = 'masala'
const etiroz = 'masala_etiroz'
const qadamlar = {
  kirish: 'Masala daftarini ochdi', shart: 'Masala shartiga o‘tdi', daftar: 'Daftarga o‘tdi',
  xarita: 'Masalalar xaritasini ochdi', ranglar: 'Ranglar izohini ochdi', tanlash: 'Masalani tanladi',
  yordam: 'Yordamni ochdi', namuna: 'Namunani ochdi', video: 'Usul videosini tanladi',
  tafsilot: 'Tekshiruv tafsilotlarini ochdi', surat: 'Surat tanladi', olib_tashlash: 'Suratni olib tashladi',
  yuborish: 'Tekshiruvga yuborishni bosdi', muammo: 'Yuborish tasdiqlanmadi', holat: 'Holatni tekshirdi',
  vosita: 'Kimyo vositalarini ochdi', bet: 'Qo‘llanma betiga o‘tdi', chiqish: 'Daftar oynasidan chiqdi',
}

function yozuv(userId, toplam, amal, sarlavha, meta = {}) {
  return { userId, toifa, amal, sarlavha, meta: { toplamId: toplam.id, nomi: toplam.nomi, dars: toplam.darsRaqam, ...meta } }
}

// Qo‘shimcha jurnal ishlamasa ham saqlangan baho o‘quvchiga qaytishi kerak.
export async function masalaQayd(userId, toplam, sarlavha, meta) {
  try {
    await prisma.profilLog.create({ data: yozuv(userId, toplam, 'masala_natija', sarlavha, meta) })
  } catch { console.warn('[masala] Jurnalga yozilmadi') }
}

export function bahoTafsiloti(jami, qatorlar = []) {
  return { yashil: jami.yashilSoni, sariq: jami.sariqSoni, kulrang: jami.kulrangSoni,
    binafsha: jami.binafshaSoni, qizil: jami.qizilSoni, otdi: Boolean(jami.otdi),
    baholar: qatorlar.map(n => [n.raqam, n.rang]) }
}

export async function masalaQadamlar(userId, toplam, qatorlar) {
  if (!Array.isArray(qatorlar) || !qatorlar.length || qatorlar.length > 15) return false
  const data = []
  const now = Date.now()
  for (const q of qatorlar) {
    if (!q || typeof q.tur !== 'string' || !Object.hasOwn(qadamlar, q.tur)) return false
    const meta = {}
    if (['tanlash','yordam','namuna','video','tafsilot'].includes(q.tur)) {
      if (!Number.isSafeInteger(q.n) || q.n < 1 || q.n > 100) return false
      meta.raqam = q.n
    }
    if (['surat','yuborish','bet'].includes(q.tur)) {
      if (!Number.isSafeInteger(q.n) || q.n < 1 || q.n > (q.tur === 'bet' ? 5000 : 6)) return false
      if (q.tur === 'bet') meta.bet = q.n
      else meta.soni = q.n
    }
    const vaqt = Math.max(now - 30000, Math.min(now, Number.isSafeInteger(q.vaqt) ? q.vaqt : now))
    data.push({ ...yozuv(userId, toplam, 'masala_qadam', qadamlar[q.tur], meta), createdAt: new Date(vaqt + data.length) })
  }
  await prisma.profilLog.createMany({ data })
  return true
}

function etirozId(userId, top, n) {
  return 'me_' + crypto.createHash('sha256').update(JSON.stringify([userId, top.id, n.raqam,
    top.providerMeta?.sorovId, top.providerMeta?.tekshirilganVaqt, n.id, n.rang])).digest('hex')
}

export async function etirozHolatlari(userId, top) {
  const map = new Map()
  if (top?.holat !== 'tekshirildi' || !top.natijalar?.length) return map
  const ids = new Map(top.natijalar.map(n => [etirozId(userId,top,n), n.raqam]))
  try {
    const rows = await prisma.profilLog.findMany({
      where: { userId, toifa, amal: etiroz, id: { in: [...ids.keys()] } },
      select: { id:true, holat:true },
    })
    for (const r of rows) if (ids.has(r.id)) map.set(ids.get(r.id), r.holat)
  } catch { console.warn('[masala] E’tirozlar olinmadi') }
  return map
}

export async function etirozYoz(userId, toplam, top, raqam, sabab) {
  const n = top?.natijalar?.find(x => x.raqam === raqam)
  if (!n || top.holat !== 'tekshirildi' || n.rang === 'yechilmagan') return null
  const sabablar = ['Yozuv noto‘g‘ri o‘qilgan', 'Hisobga qo‘shilmayman', 'Javob kalitini tekshiring', 'Boshqa sabab']
  if (!Number.isInteger(sabab) || !sabablar[sabab]) return null
  const id = etirozId(userId, top, n)
  const data = yozuv(userId, toplam, etiroz, sabablar[sabab], {
    topshiriqId: top.id, raqam, rang: n.rang, qabul: top.providerMeta?.sorovId || null, natijaId: n.id || null,
  })
  return prisma.profilLog.upsert({ where: { id }, update: {}, create: { ...data, id, holat: 'ochiq' }, select: { holat: true } })
}

export async function jurnalOl(params) {
  const userId = params.get('ishtirokchi')?.trim()
  const q = (params.get('q') || '').trim().slice(0, 70)
  const filtr = params.get('tur')
  const page = Math.max(1, Math.min(10000, parseInt(params.get('bet'), 10) || 1))
  const where = { toifa, ...(userId ? { userId } : q ? { user: { OR: [
    { username: { contains: q, mode: 'insensitive' } }, { fullName: { contains: q, mode: 'insensitive' } },
  ] } } : {}) }
  const ochiq = { ...where, amal: etiroz, holat: 'ochiq' }
  const [rows, soni] = await Promise.all([
    prisma.profilLog.findMany({
      where: filtr === 'ochiq' ? ochiq : filtr === 'natija' ? { ...where, amal: 'masala_natija' } : where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page-1)*25, take: 26,
      select: { id: true, userId: true, user: { select: { username: true, fullName: true } },
        amal: true, sarlavha: true, holat: true, meta: true, createdAt: true },
    }), prisma.profilLog.count({ where: ochiq }),
  ])
  return { success: true, soni, yana: rows.length > 25, rows: rows.slice(0, 25) }
}

export async function etirozYop(id, adminId) {
  const row = await prisma.profilLog.findFirst({ where: { id, toifa, amal: etiroz, holat: 'ochiq' } })
  if (!row) return false
  const res = await prisma.profilLog.updateMany({ where: { id, toifa, amal: etiroz, holat: 'ochiq' },
    data: { holat: 'korildi', meta: { ...row.meta, adminId, korildi: new Date().toISOString() } } })
  return res.count === 1
}

// lib/ilova-daraxt.js
// Cheksiz kurs daraxti, 7 ta doimiy bosh turkum va obuna/sinov muddati hisob-kitobi.
import { prisma } from './prisma.js'
import { isAdminRole } from './roles.js'

export const YETTI_KATEGORIYA = [
  {
    slug: 'kimyo-0-dan',
    nomi: 'Kimyo 0 dan',
    qisqaNomi: 'Asosiy kurs',
    tavsif: 'Noldan mukammal darajagacha chorakma-chorak tizimli kimyo kursi.',
    turkumTuri: 'nazariy',
    ikon: 'atom',
    rang: '#06b6d4',
    ketmaKet: true,
    otishFoiz: 80,
    quizKetmaKetSoni: 3,
    narxSom: 0, // Choraklar ichida narx belgilanadi
    obunaKun: 30,
    tartib: 1,
  },
  {
    slug: 'organik-kimyo-0-dan',
    nomi: 'Organik kimyo 0 dan',
    qisqaNomi: 'Organika',
    tavsif: 'Uglevodorodlardan biopolimerlargacha bosqichma-bosqich organik kimyo.',
    turkumTuri: 'nazariy',
    ikon: 'benzol',
    rang: '#8b5cf6',
    ketmaKet: true,
    otishFoiz: 80,
    quizKetmaKetSoni: 3,
    narxSom: 150000,
    obunaKun: 30,
    tartib: 2,
  },
  {
    slug: 'quiz-testlar',
    nomi: 'Quiz testlar',
    qisqaNomi: 'Ochiq mavzularni qayta yechish',
    tavsif: 'Kurs ishtirokchilari uchun o‘z kursidagi ochiq mavzu testlarini qayta ishlash bo‘limi.',
    turkumTuri: 'quiz',
    ikon: 'quiz',
    rang: '#ec4899',
    ketmaKet: false,
    otishFoiz: 80,
    quizKetmaKetSoni: 3,
    narxSom: 90000,
    obunaKun: 30,
    tartib: 3,
  },
  {
    slug: 'masala-darslari',
    nomi: 'Masala darslari',
    qisqaNomi: 'Ochiq masalalarni qayta yechish',
    tavsif: 'Kurs ishtirokchilari uchun ochiq masala to‘plamlari va 10 xil yechim usullari.',
    turkumTuri: 'masala',
    ikon: 'hisob',
    rang: '#f59e0b',
    ketmaKet: true,
    otishFoiz: 80,
    quizKetmaKetSoni: 1,
    narxSom: 150000,
    obunaKun: 30,
    tartib: 4,
  },
  {
    slug: 'elementlar-kimyosi',
    nomi: 'Elementlar kimyosi',
    qisqaNomi: 'Anorganik',
    tavsif: 'Metall va metallmaslar xossalari, olinishi va xarakterli reaksiyalari.',
    turkumTuri: 'elementlar',
    ikon: 'jadval',
    rang: '#10b981',
    ketmaKet: false,
    otishFoiz: 80,
    quizKetmaKetSoni: 3,
    narxSom: 90000,
    obunaKun: 30,
    tartib: 5,
  },
  {
    slug: 'kimyoviy-reaksiyalar',
    nomi: 'Kimyoviy reaksiyalar',
    qisqaNomi: 'Reaksiyalar',
    tavsif: 'Oksidlanish-qaytarilish, ion almashinish va muhim kimyoviy jarayonlar.',
    turkumTuri: 'reaksiyalar',
    ikon: 'reaksiya',
    rang: '#38bdf8',
    ketmaKet: false,
    otishFoiz: 80,
    quizKetmaKetSoni: 3,
    narxSom: 90000,
    obunaKun: 30,
    tartib: 6,
  },
  {
    slug: 'audio-kitoblar',
    nomi: 'Audio kitoblar',
    qisqaNomi: 'Audio dars',
    tavsif: 'Yo‘lda va bo‘sh vaqtda tinglash uchun kimyo audio darsliklari.',
    turkumTuri: 'audio',
    ikon: 'audio',
    rang: '#a855f7',
    ketmaKet: false,
    otishFoiz: 80,
    quizKetmaKetSoni: 1,
    narxSom: 70000,
    obunaKun: 30,
    tartib: 7,
  },
]

let oxirgiDaraxtSyncMs = 0
let daraxtSyncInFlight = null

/**
 * Bazada 7 ta asosiy turkum va "Kimyo 0 dan — 1-chorak" borligini ta'minlaydi,
 * mavjud "kimyo-0-dan-2-chorak" kursini esa avtomatik "Kimyo 0 dan" ostiga ulaydi.
 */
export async function yettiKategoriyaTaminla({ majburiy = false } = {}) {
  const hozir = Date.now()
  if (!majburiy && hozir - oxirgiDaraxtSyncMs < 5 * 60 * 1000) return
  if (daraxtSyncInFlight) return daraxtSyncInFlight
  daraxtSyncInFlight = (async () => {
    try {

  if (typeof prisma.kurs.createMany === 'function') {
    await prisma.kurs.createMany({ data: YETTI_KATEGORIYA, skipDuplicates: true }).catch(() => {})
  }
  const mavjudlar = await prisma.kurs.findMany({
    select: { id: true, slug: true, otaId: true, narxSom: true },
  })
  const bySlug = new Map(mavjudlar.map((k) => [k.slug, k]))

  for (const kat of YETTI_KATEGORIYA) {
    if (!bySlug.has(kat.slug)) {
      const yaratilgan = await prisma.kurs
        .create({ data: kat, select: { id: true, slug: true, otaId: true, narxSom: true } })
        .catch(() => null)
      if (yaratilgan) bySlug.set(yaratilgan.slug, yaratilgan)
    }
  }

  const kimyo0 = bySlug.get('kimyo-0-dan')
  if (kimyo0) {
    if (!bySlug.has('kimyo-0-dan-1-chorak')) {
      await prisma.kurs
        .create({
          data: {
            slug: 'kimyo-0-dan-1-chorak',
            nomi: 'Kimyo 0 dan — 1-chorak',
            qisqaNomi: '1-chorak (1–16)',
            tavsif: 'Boshlang‘ich tushunchalar, atom tuzilishi va davriy qonun (1–16-darslar).',
            otaId: kimyo0.id,
            turkumTuri: 'nazariy',
            ikon: 'atom',
            rang: '#06b6d4',
            ketmaKet: true,
            otishFoiz: 80,
            quizKetmaKetSoni: 3,
            narxSom: 150000,
            obunaKun: 30,
            faol: true,
            tartib: 1,
          },
        })
        .catch((err) => {
          if (err?.code !== 'P2002') throw err
        })
    }

    const chorak2 = bySlug.get('kimyo-0-dan-2-chorak')
    if (chorak2 && !chorak2.otaId) {
      await prisma.kurs.update({
        where: { id: chorak2.id },
        data: {
          otaId: kimyo0.id,
          turkumTuri: 'nazariy',
          ketmaKet: true,
          ...(chorak2.narxSom === 0 ? { narxSom: 150000 } : {}),
        },
      })
    }
  }

  const organika = bySlug.get('organik-kimyo-0-dan')
  if (organika) {
    if (!bySlug.has('organik-kimyo-1-chorak')) {
      await prisma.kurs
        .create({
          data: {
            slug: 'organik-kimyo-1-chorak',
            nomi: 'Organik kimyo — 1-chorak',
            qisqaNomi: '1-chorak (1–15 · Alkanlar)',
            tavsif: 'Tuzilish nazariyasi, alkanlar, izomeriya, IUPAC va reaksiyalar (1–15-darslar).',
            otaId: organika.id,
            turkumTuri: 'nazariy',
            ikon: 'benzol',
            rang: '#8b5cf6',
            ketmaKet: true,
            otishFoiz: 80,
            quizKetmaKetSoni: 3,
            narxSom: 150000,
            obunaKun: 30,
            faol: true,
            tartib: 1,
          },
        })
        .catch((err) => {
          if (err?.code !== 'P2002') throw err
        })
    }
    if (!bySlug.has('organik-kimyo-2-chorak')) {
      await prisma.kurs
        .create({
          data: {
            slug: 'organik-kimyo-2-chorak',
            nomi: 'Organik kimyo — 2-chorak',
            qisqaNomi: '2-chorak (16–30 · Alkenlar)',
            tavsif: 'Sikloalkanlar, qo‘sh bog‘, Markovnikov, Zaytsev va polimerlanish (16–30-darslar).',
            otaId: organika.id,
            turkumTuri: 'nazariy',
            ikon: 'benzol',
            rang: '#a855f7',
            ketmaKet: true,
            otishFoiz: 80,
            quizKetmaKetSoni: 3,
            narxSom: 150000,
            obunaKun: 30,
            faol: true,
            tartib: 2,
          },
        })
        .catch((err) => {
          if (err?.code !== 'P2002') throw err
        })
    }
  }
      oxirgiDaraxtSyncMs = Date.now()
    } finally {
      daraxtSyncInFlight = null
    }
  })()
  return daraxtSyncInFlight
}

export function azolikFaolmi(azolik, hozir = new Date()) {
  if (!azolik || azolik.holat !== 'faol') return false
  if (azolik.tugashAt && new Date(azolik.tugashAt).getTime() <= hozir.getTime()) {
    return false
  }
  return true
}

/**
 * Foydalanuvchi uchun kurslar daraxtini va har bir kursning ochiqlik/sinov/obuna holatini tuzadi.
 */
export function kursDaraxtiniTuz({
  kurslar = [],
  azoliklar = [],
  adminmi = false,
  hozir = new Date(),
}) {
  const byId = new Map()
  const azolikMap = new Map()

  for (const a of azoliklar) {
    if (azolikFaolmi(a, hozir)) {
      azolikMap.set(a.kursId, a)
    }
  }

  for (const k of kurslar) {
    if (k?.turkumTuri === 'bepul_duel') continue
    byId.set(k.id, {
      id: k.id,
      slug: k.slug,
      nomi: k.nomi,
      qisqaNomi: k.qisqaNomi || null,
      tavsif: k.tavsif || null,
      rang: k.rang || '#06b6d4',
      otaId: k.otaId || null,
      turkumTuri: k.turkumTuri || 'nazariy',
      ikon: k.ikon || null,
      ketmaKet: Boolean(k.ketmaKet),
      otishFoiz: Number(k.otishFoiz) || 80,
      quizKetmaKetSoni: Number(k.quizKetmaKetSoni) || 3,
      narxSom: Number(k.narxSom) || 0,
      obunaKun: k.obunaKun != null && Number.isFinite(Number(k.obunaKun)) ? Number(k.obunaKun) : 30,
      tartib: Number(k.tartib) || 0,
      testSoni: k._count?.testlar || 0,
      videoSoni: k._count?.videolar || 0,
      qollanmaSoni: k._count?.qollanmalar || 0,
      bolalar: [],
    })
  }

  // Ota-bola zanjiri bo'yicha eng yuqori ustunlikdagi faol a'zolik (pullik ota obuna > boladagi cheklangan sinov)
  const samaraliAzolik = (kursId) => {
    let cur = byId.get(kursId)
    let depth = 0
    let engYaxshi = null
    while (cur && depth < 10) {
      const a = azolikMap.get(cur.id)
      if (a) {
        if (a.manba !== 'trial') return a
        if (!engYaxshi) engYaxshi = a
      }
      cur = cur.otaId ? byId.get(cur.otaId) : null
      depth += 1
    }
    return engYaxshi
  }

  const faolKursIshtirokchisi =
    adminmi ||
    [...azolikMap.values()].some((a) => {
      if (a?.manba === 'trial') return false
      const k = byId.get(a.kursId)
      if (!k) return false
      return k.turkumTuri !== 'audio'
    })
  const ildizlar = []
  for (const tugun of byId.values()) {
    const a = samaraliAzolik(tugun.id)
    // Quiz testlar va Masala darslari bo'limlari har qanday faol kurs ishtirokchisiga DOIM OCHIQ
    // (ichida faqat o'z obuna bo'lgan kursining ochiq mavzulari ko'rinadi).
    const umumiyOchiqBolim =
      faolKursIshtirokchisi &&
      !tugun.otaId &&
      (tugun.turkumTuri === 'quiz' || tugun.turkumTuri === 'masala')
    tugun.ochiq = adminmi || Boolean(a) || umumiyOchiqBolim
    tugun.sinovmi = Boolean(a?.manba === 'trial')
    tugun.sinovDarsChegarasi = a?.sinovDarsChegarasi ?? null
    tugun.obunaTugashAt = a?.tugashAt ? new Date(a.tugashAt).toISOString() : null
    tugun.manba = adminmi ? 'admin' : a?.manba || (umumiyOchiqBolim ? 'kurs_azo' : null)

    if (tugun.otaId && byId.has(tugun.otaId)) {
      byId.get(tugun.otaId).bolalar.push(tugun)
    } else {
      ildizlar.push(tugun)
    }
  }

  // Agar biror bo'limning kamida bitta bolasi ochiq bo'lsa, ota bo'lim "qisman ochiq" hisoblanadi
  const holatYangila = (node, visited = new Set()) => {
    if (!node || visited.has(node.id)) return
    visited.add(node.id)
    node.bolalar.sort((a, b) => a.tartib - b.tartib)
    let bolasiOchiq = false
    let bolasiSinov = false
    for (const ch of node.bolalar) {
      holatYangila(ch, visited)
      if (ch.ochiq) bolasiOchiq = true
      if (ch.sinovmi || ch.qismanSinov) bolasiSinov = true
    }
    node.qismanOchiq = !node.ochiq && bolasiOchiq
    node.qismanSinov = !node.sinovmi && bolasiSinov
  }

  ildizlar.sort((a, b) => a.tartib - b.tartib)
  for (const r of ildizlar) holatYangila(r)

  const ochiqIds = [...byId.values()]
    .filter((k) => k.ochiq)
    .map((k) => k.id)

  return {
    ildizlar,
    tekisRoyxat: [...byId.values()],
    ochiqIds,
    azolikMap,
  }
}

function ixtiyoriyMetodOl(obyekt, metod) {
  if (!obyekt) return null
  try {
    const fn = obyekt[metod]
    return typeof fn === 'function' ? fn.bind(obyekt) : null
  } catch {
    return null
  }
}

/**
 * Bepul sinov beriladigan asosiy kursni serverda yagona joyda aniqlaydi.
 * GET /api/ilova/kurs/holat va POST /api/ilova/kurs/sinov aynan shu qoidani ishlatadi.
 */
export async function sinovKursiniAniqla(client = prisma) {
  let kursModel = null
  try {
    kursModel = client?.kurs || null
  } catch {
    kursModel = null
  }
  const findUnique = ixtiyoriyMetodOl(kursModel, 'findUnique')
  const findFirst = ixtiyoriyMetodOl(kursModel, 'findFirst')
  if (!findUnique && !findFirst) {
    return { tekshirildi: false, kurs: null }
  }

  if (findUnique) {
    const birinchiChorak = await findUnique({
      where: { slug: 'kimyo-0-dan-1-chorak' },
    }).catch(() => null)
    if (birinchiChorak && birinchiChorak.faol !== false) {
      return {
        tekshirildi: true,
        kurs: {
          id: birinchiChorak.id,
          slug: birinchiChorak.slug || 'kimyo-0-dan-1-chorak',
          nomi: birinchiChorak.nomi || 'Kimyo 0 dan — 1-chorak',
        },
      }
    }
  }

  if (findFirst) {
    const zaxiraKurs = await findFirst({
      where: { faol: true, ota: { slug: 'kimyo-0-dan' } },
      orderBy: { tartib: 'asc' },
    }).catch(() => null)
    if (zaxiraKurs && zaxiraKurs.faol !== false) {
      return {
        tekshirildi: true,
        kurs: {
          id: zaxiraKurs.id,
          slug: zaxiraKurs.slug || null,
          nomi: zaxiraKurs.nomi || null,
        },
      }
    }
  }

  return { tekshirildi: true, kurs: null }
}

/**
 * Foydalanuvchining 3 kunlik sinov huquqini va taklif etilayotgan aniq sinov kursini tekshiradi.
 */
export async function sinovHuquqiniTekshir(user, client = prisma) {
  if (!user) {
    return { mumkin: false, sabab: 'auth_yoq', kursId: null, kursNomi: null, kursSlug: null }
  }
  if (isAdminRole(user.role)) {
    return { mumkin: false, sabab: 'admin', kursId: null, kursNomi: null, kursSlug: null }
  }

  const [sozlama, sinovKursInfo] = await Promise.all([
    client.ilovaSozlama.findUnique({ where: { id: 'asosiy' } }),
    sinovKursiniAniqla(client),
  ])
  const sinovKun = Math.max(1, Number(sozlama?.sinovKun) || 3)
  const sinovDarsSoni = Math.max(1, Number(sozlama?.sinovDarsSoni) || 3)
  const maqsadKurs = sinovKursInfo.kurs
  const kursMaydonlari = {
    kursId: maqsadKurs?.id || null,
    kursNomi: maqsadKurs?.nomi || null,
    kursSlug: maqsadKurs?.slug || null,
  }
  const tgUlangan = Boolean(user.telegramUlanish?.chatId)

  const hozir = new Date()
  const pullikAzolik = await client.kursAzolik.findFirst({
    where: {
      userId: user.id,
      holat: 'faol',
      manba: { not: 'trial' },
      OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }],
    },
    select: { id: true },
  })
  if (pullikAzolik) {
    return {
      mumkin: false,
      sabab: 'pullik_bor',
      sinovKun,
      sinovDarsSoni,
      tgUlangan,
      ...kursMaydonlari,
    }
  }

  if (user.ilovaSinovBoshlandiAt) {
    return {
      mumkin: false,
      sabab: 'ishlatilgan',
      sinovKun,
      sinovDarsSoni,
      tgUlangan,
      ...kursMaydonlari,
    }
  }

  if (sinovKursInfo.tekshirildi && !maqsadKurs) {
    return {
      mumkin: false,
      sabab: 'kurs_yoq',
      sinovKun,
      sinovDarsSoni,
      tgUlangan,
      ...kursMaydonlari,
    }
  }

  const chatId = user.telegramUlanish?.chatId || null
  if (!chatId) {
    return {
      mumkin: false,
      sabab: 'tg_ulanmagan',
      sinovKun,
      sinovDarsSoni,
      tgUlangan: false,
      ...kursMaydonlari,
    }
  }

  const avvalTgIshlatgan = await client.user.findFirst({
    where: { ilovaSinovTgChatId: chatId, id: { not: user.id } },
    select: { id: true },
  })
  if (avvalTgIshlatgan) {
    return {
      mumkin: false,
      sabab: 'tg_ishlatilgan',
      sinovKun,
      sinovDarsSoni,
      tgUlangan: true,
      ...kursMaydonlari,
    }
  }

  return {
    mumkin: true,
    sabab: null,
    sinovKun,
    sinovDarsSoni,
    tgUlangan: true,
    ...kursMaydonlari,
  }
}

import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')

const tolovRoute = await import('../app/api/ilova/kurs/tolov/route.js')
const adminTolovRoute = await import('../app/api/admin/ilova-kurs/tolov/route.js')
const adminKursRoute = await import('../app/api/admin/ilova-kurs/route.js')
const sinovRoute = await import('../app/api/ilova/kurs/sinov/route.js')
const holatRoute = await import('../app/api/ilova/kurs/holat/route.js')
const audioRoute = await import('../app/api/ilova/kurs/audio/route.js')
const videoRoute = await import('../app/api/ilova/kurs/video/route.js')
const tgWebhookRoute = await import('../app/api/telegram/webhook/route.js')
const masalaRoute = await import('../app/api/ilova/kurs/masala/route.js')
const adminMasalaRoute = await import('../app/api/admin/ilova-kurs/masala/route.js')
const pushRoute = await import('../app/api/ilova/kurs/push/route.js')
const mashqRoute = await import('../app/api/ilova/kurs/mashq/route.js')
const shikoyatRoute = await import('../app/api/ilova/kurs/savol-shikoyati/route.js')
const testRoute = await import('../app/api/ilova/kurs/test/route.js')
const duelRoute = await import('../app/api/ilova/kurs/duel/route.js')
const authRoute = await import('../app/api/ilova/kurs/auth/route.js')
const elonTasdiqRoute = await import('../app/api/ilova/kurs/elon/tasdiq/route.js')
const { MASALA_RANG } = await import('../lib/ilova-masala-v1.js')
const { DUEL_GOLIB_XP, jonliTop5Tuz, reytingTartibla, testOzlashtirishHolati } = await import('../lib/ilova-kurs.js')
const { toshkentKunOraligi } = await import('../lib/faoliyat.js')
const { top5MukofotlarniHisobla, kursTestReytinginiOl } = await import('../lib/ilova-kurs-reyting.js')
const reytingRoute = await import('../app/api/ilova/kurs/reyting/route.js')

function klon(v) {
  if (v instanceof Date) return new Date(v.getTime())
  if (Array.isArray(v)) return v.map(klon)
  if (v && typeof v === 'object') {
    const out = {}
    for (const [k, val] of Object.entries(v)) out[k] = klon(val)
    return out
  }
  return v
}

function pngFaylYasa(hajm = 2048, urug = 1, nom = `chek-${urug}.png`) {
  const buf = Buffer.alloc(hajm, urug & 0xff)
  buf[0] = 0x89
  buf[1] = 0x50
  buf[2] = 0x4e
  buf[3] = 0x47
  buf[4] = 0x0d
  buf[5] = 0x0a
  buf[6] = 0x1a
  buf[7] = 0x0a
  buf.writeUInt32BE(urug >>> 0, 12)
  return new File([buf], nom, { type: 'image/png' })
}

function sorovYasa(url, { method = 'GET', body = null, headers = {}, formData = null } = {}) {
  return {
    url,
    method,
    headers: new Headers(headers),
    async json() {
      return body
    },
    async formData() {
      return formData
    },
  }
}

function yaratToLiqIlovaMock({ sinovKun = 5, sinovDarsSoni = 4 } = {}) {
  const sozlama = {
    id: 'asosiy',
    reklamaSarlavha: 'JDA Kimyo',
    reklamaMatn: 'Tizimli kimyo kursi',
    afzalliklar: ['Video', 'Test', 'Masala'],
    tgAloqaUrl: 'https://t.me/jdakimyouz',
    tgAloqaMatn: 'Bog‘lanish',
    tolovKartaRaqam: '8600 1234 5678 9012',
    tolovKartaEgasi: 'JDA USTOZ',
    tolovIzoh: 'Aniq noyob summani o‘tkazing',
    sinovKun,
    sinovDarsSoni,
  }

  const kurslar = new Map([
    [
      'kat_kimyo0',
      {
        id: 'kat_kimyo0',
        slug: 'kimyo-0-dan',
        nomi: 'Kimyo 0 dan',
        qisqaNomi: 'Asosiy',
        otaId: null,
        turkumTuri: 'nazariy',
        ketmaKet: true,
        otishFoiz: 80,
        quizKetmaKetSoni: 3,
        narxSom: 0,
        obunaKun: 30,
        faol: true,
        tartib: 1,
      },
    ],
    [
      'kurs_a',
      {
        id: 'kurs_a',
        slug: 'kimyo-0-dan-1-chorak',
        nomi: 'Kimyo 0 dan — 1-chorak',
        qisqaNomi: '1-chorak',
        otaId: 'kat_kimyo0',
        turkumTuri: 'nazariy',
        ketmaKet: false,
        otishFoiz: 80,
        quizKetmaKetSoni: 3,
        narxSom: 150000,
        obunaKun: 30,
        faol: true,
        tartib: 1,
      },
    ],
    [
      'kurs_b',
      {
        id: 'kurs_b',
        slug: 'organik-kimyo-1-chorak',
        nomi: 'Organik kimyo — 1-chorak',
        qisqaNomi: 'Organika 1',
        otaId: null,
        turkumTuri: 'nazariy',
        ketmaKet: false,
        otishFoiz: 80,
        quizKetmaKetSoni: 3,
        narxSom: 160000,
        obunaKun: 30,
        faol: true,
        tartib: 2,
      },
    ],
    [
      'kurs_c',
      {
        id: 'kurs_c',
        slug: 'elementlar-kimyosi',
        nomi: 'Elementlar kimyosi',
        qisqaNomi: 'Anorganika',
        otaId: null,
        turkumTuri: 'elementlar',
        ketmaKet: false,
        otishFoiz: 80,
        quizKetmaKetSoni: 3,
        narxSom: 90000,
        obunaKun: 30,
        faol: true,
        tartib: 3,
      },
    ],
    [
      'kurs_audio7',
      {
        id: 'kurs_audio7',
        slug: '7-sinf-audiokitob',
        nomi: '7-sinf audio kitobi',
        qisqaNomi: '7-sinf',
        otaId: null,
        turkumTuri: 'audio',
        ketmaKet: false,
        otishFoiz: 80,
        quizKetmaKetSoni: 1,
        narxSom: 70000,
        obunaKun: 30,
        faol: true,
        tartib: 4,
      },
    ],
  ])

  const users = new Map([
    [
      'u_yangi',
      {
        id: 'u_yangi',
        userId: 1001,
        username: 'yangi_talaba',
        fullName: 'Yangi Talaba',
        email: 'yangi@example.com',
        emailVerified: new Date(),
        role: 'student',
        isBanned: false,
        ilovaSinovBoshlandiAt: null,
        ilovaSinovTgChatId: null,
        telegramUlanish: null,
      },
    ],
    [
      'u_talaba1',
      {
        id: 'u_talaba1',
        userId: 1002,
        username: 'talaba1',
        fullName: 'Talaba Bir',
        email: 't1@example.com',
        role: 'student',
        isBanned: false,
        ilovaSinovBoshlandiAt: null,
        ilovaSinovTgChatId: null,
        telegramUlanish: { chatId: '700101', username: 'talaba1_tg', xabarlar: true },
      },
    ],
    [
      'u_talaba2',
      {
        id: 'u_talaba2',
        userId: 1003,
        username: 'talaba2',
        fullName: 'Talaba Ikki',
        email: 't2@example.com',
        role: 'student',
        isBanned: false,
        ilovaSinovBoshlandiAt: null,
        ilovaSinovTgChatId: null,
        telegramUlanish: { chatId: '700202', username: 'talaba2_tg', xabarlar: true },
      },
    ],
    [
      'u_admin',
      {
        id: 'u_admin',
        userId: 9999,
        username: 'bosh_ustoz',
        fullName: 'Bosh Ustoz',
        email: 'admin@jdakimyo.uz',
        role: 'superadmin',
        isBanned: false,
        ilovaSinovBoshlandiAt: null,
        ilovaSinovTgChatId: null,
        telegramUlanish: { chatId: '900999', username: 'ustoz_tg', xabarlar: true },
      },
    ],
  ])

  let tolovSeq = 1
  let azoSeq = 1
  const tolovlar = new Map()
  const azoliklar = new Map() // key: `${kursId}:${userId}`
  const audioTinglashlar = new Map() // key: `${audioId}:${userId}`
  const videoKorishlar = new Map() // key: `${videoId}:${userId}`
  const elonlar = new Map()
  const elonTasdiqlar = new Set() // `${elonId}:${userId}`
  const mavzuTestlar = new Map()
  const mavzuUrinishlar = new Map()
  const topMukofotlar = new Map()
  const savolBanklar = new Map()
  const savolBelgilar = new Map() // `${userId}:${testId}:${savolId}:${turi}`
  const savolShikoyatlar = new Map()
  const duellar = new Map()
  const kirishKodlar = new Map()
  const telegramKodlar = new Map() // kod -> { id, userId, kod, amalQiladi }
  const pushObunalar = new Map() // endpoint -> { id, userId, endpoint, p256dh, auth, faol, xatoSoni }
  const eslatmaLoglar = []
  let urinishSeq = 1
  let mukofotSeq = 1
  let shikoyatSeq = 1
  let duelSeq = 1
  let kodSeq = 1
  const auditLoglar = []

  const audiolar = [
    {
      id: 'aud_7_bob1',
      kursId: 'kurs_audio7',
      darsRaqam: 1,
      nomi: 'Kimyo olamiga kirish va ilmiy tadqiqot',
      tavsif: '1-bob',
      muqovaUrl: null,
      manbaTuri: 'blob',
      r2Kalit: null,
      audioUrl: 'https://public.blob.vercel-storage.com/7sinf-bob1.mp3',
      davomiylikSoniya: 600,
      hajmBayt: null,
      holat: 'faol',
      tartib: 1,
    },
  ]

  const videolar = [
    {
      id: 'vid_d1',
      kursId: 'kurs_a',
      darsRaqam: 1,
      turRaqami: 0,
      bolim: 'dars',
      nomi: '1-dars: Atom tuzilishi',
      manbaTuri: 'gdrive',
      driveFileId: '1AbCdEfGhIjKlMnOpQrStUv',
      r2Kalit: null,
      davomiylikSoniya: 600,
      holat: 'faol',
      majburiyKorish: true,
    },
    {
      id: 'vid_d5',
      kursId: 'kurs_a',
      darsRaqam: 5,
      turRaqami: 0,
      bolim: 'dars',
      nomi: '5-dars: Kimyoviy bog‘lanish',
      manbaTuri: 'gdrive',
      driveFileId: '1ZyXwVuTsRqPoNmLkJiHgFe',
      r2Kalit: null,
      davomiylikSoniya: 600,
      holat: 'faol',
      majburiyKorish: true,
    },
  ]

  function azolikMosmi(a, where = {}) {
    if (!a) return false
    if (where.id && a.id !== where.id) return false
    if (where.userId && a.userId !== where.userId) return false
    if (where.kursId) {
      if (typeof where.kursId === 'string' && a.kursId !== where.kursId) return false
      if (Array.isArray(where.kursId?.in) && !where.kursId.in.includes(a.kursId)) return false
    }
    if (where.holat && a.holat !== where.holat) return false
    if (where.manba?.not && a.manba === where.manba.not) return false
    if (where.kurs?.faol !== undefined) {
      const k = kurslar.get(a.kursId)
      if (!k || Boolean(k.faol) !== Boolean(where.kurs.faol)) return false
    }
    if (Array.isArray(where.OR)) {
      const mos = where.OR.some((shart) => {
        if ('tugashAt' in shart) {
          if (shart.tugashAt === null) return a.tugashAt === null
          if (shart.tugashAt?.gt) return Boolean(a.tugashAt && new Date(a.tugashAt) > new Date(shart.tugashAt.gt))
        }
        return azolikMosmi(a, shart)
      })
      if (!mos) return false
    }
    return true
  }

  function tolovBoyit(t) {
    if (!t) return null
    const c = klon(t)
    const k = kurslar.get(c.kursId)
    const u = users.get(c.userId)
    if (k) c.kurs = klon(k)
    if (u) c.user = klon(u)
    return c
  }

  function tolovMosmi(t, where = {}) {
    if (!t) return false
    if (where.id) {
      if (typeof where.id === 'string' && t.id !== where.id) return false
      if (where.id?.not && t.id === where.id.not) return false
      if (Array.isArray(where.id?.in) && !where.id.in.includes(t.id)) return false
    }
    if (where.userId && t.userId !== where.userId) return false
    if (where.kursId && t.kursId !== where.kursId) return false
    if (where.chekHash && t.chekHash !== where.chekHash) return false
    if ('chekRasmUrl' in where) {
      if (where.chekRasmUrl === null && t.chekRasmUrl !== null) return false
      if (where.chekRasmUrl?.not === null && t.chekRasmUrl === null) return false
    }
    if (where.holat) {
      if (typeof where.holat === 'string' && t.holat !== where.holat) return false
      if (where.holat?.not && t.holat === where.holat.not) return false
      if (Array.isArray(where.holat?.in) && !where.holat.in.includes(t.holat)) return false
    }
    if (where.summa !== undefined && Number(t.summa) !== Number(where.summa)) return false
    if (where.createdAt?.gte && new Date(t.createdAt) < new Date(where.createdAt.gte)) return false
    return true
  }

  const sorovLimit = yaratSorovLimitMock()

  const db = {
    ...sorovLimit,
    _state: {
      users,
      kurslar,
      tolovlar,
      azoliklar,
      audioTinglashlar,
      videoKorishlar,
      elonlar,
      elonTasdiqlar,
      mavzuTestlar,
      mavzuUrinishlar,
      topMukofotlar,
      savolBanklar,
      savolBelgilar,
      savolShikoyatlar,
      duellar,
      kirishKodlar,
      telegramKodlar,
      pushObunalar,
      eslatmaLoglar,
      auditLoglar,
      sozlama,
      tolovQosh(data) {
        const id = data.id || `tol_${tolovSeq++}`
        const row = {
          id,
          userId: data.userId,
          kursId: data.kursId,
          summa: data.summa ?? 150000,
          noyobSumma: data.noyobSumma ?? 150055,
          tranzaksiyaId: data.tranzaksiyaId || `JDA-M-${tolovSeq}`,
          chekRasmUrl: data.chekRasmUrl ?? null,
          chekHash: data.chekHash ?? null,
          holat: data.holat || 'kutilmoqda',
          manba: data.manba || 'karta_chek',
          aiTahlil: data.aiTahlil ?? null,
          adminIzoh: data.adminIzoh ?? null,
          tasdiqlaganAdminId: data.tasdiqlaganAdminId ?? null,
          tasdiqlanganAt: data.tasdiqlanganAt ?? null,
          createdAt: data.createdAt || new Date(),
          updatedAt: data.updatedAt || new Date(),
        }
        tolovlar.set(id, row)
        return klon(row)
      },
    },
    ilovaSozlama: {
      findUnique: async () => klon(sozlama),
    },
    auditLog: {
      create: async ({ data }) => {
        auditLoglar.push(klon(data))
        return { id: `audit_${auditLoglar.length}`, ...klon(data) }
      },
    },
    telegramUlanish: {
      findUnique: async ({ where }) => {
        for (const u of users.values()) {
          if (where?.chatId && u.telegramUlanish?.chatId === where.chatId) {
            return { id: `tgu_${u.id}`, chatId: where.chatId, userId: u.id, ...klon(u.telegramUlanish), user: klon(u) }
          }
          if (where?.userId && u.id === where.userId && u.telegramUlanish) {
            return { id: `tgu_${u.id}`, userId: u.id, ...klon(u.telegramUlanish), user: klon(u) }
          }
        }
        return null
      },
      create: async ({ data }) => {
        const u = users.get(data?.userId)
        if (!u) throw new Error('User topilmadi')
        if (u.telegramUlanish) {
          const err = new Error('Unique constraint failed')
          err.code = 'P2002'
          throw err
        }
        for (const boshqa of users.values()) {
          if (boshqa.telegramUlanish?.chatId === data?.chatId) {
            const err = new Error('Unique constraint failed')
            err.code = 'P2002'
            throw err
          }
        }
        u.telegramUlanish = { xabarlar: true, ...klon(data) }
        return { id: `tgu_${u.id}`, userId: u.id, ...klon(u.telegramUlanish) }
      },
      deleteMany: async ({ where }) => {
        let count = 0
        for (const u of users.values()) {
          if (
            u.telegramUlanish &&
            ((where?.chatId && u.telegramUlanish.chatId === where.chatId) ||
              (where?.userId && u.id === where.userId))
          ) {
            u.telegramUlanish = null
            count += 1
          }
        }
        return { count }
      },
      upsert: async ({ where, create, update }) => {
        const u = users.get(where?.userId || create?.userId)
        if (!u) throw new Error('User topilmadi')
        if (u.telegramUlanish) {
          u.telegramUlanish = { ...u.telegramUlanish, ...klon(update) }
        } else {
          u.telegramUlanish = { xabarlar: true, ...klon(create) }
        }
        return { id: `tgu_${u.id}`, userId: u.id, ...klon(u.telegramUlanish) }
      },
      update: async ({ where, data }) => {
        for (const u of users.values()) {
          if ((where?.userId && u.id === where.userId) || (where?.chatId && u.telegramUlanish?.chatId === where.chatId)) {
            if (u.telegramUlanish) Object.assign(u.telegramUlanish, klon(data))
            return klon(u.telegramUlanish)
          }
        }
        return null
      },
    },
    telegramKod: {
      findUnique: async ({ where }) => {
        const yozuv = telegramKodlar.get(where?.kod)
        if (!yozuv) return null
        return { ...klon(yozuv), user: klon(users.get(yozuv.userId) || null) }
      },
      delete: async ({ where }) => {
        for (const [k, v] of telegramKodlar.entries()) {
          if (v.id === where?.id || k === where?.kod) {
            telegramKodlar.delete(k)
            return klon(v)
          }
        }
        return null
      },
      deleteMany: async ({ where }) => {
        let count = 0
        for (const [k, v] of [...telegramKodlar.entries()]) {
          if (v.id === where?.id || k === where?.kod || v.userId === where?.userId) {
            telegramKodlar.delete(k)
            count += 1
          }
        }
        return { count }
      },
    },
    telegramBotKod: {
      deleteMany: async () => ({ count: 0 }),
    },
    profilLog: {
      create: async () => ({ id: 'pl_1' }),
    },
    ilovaPushObuna: {
      upsert: async ({ where, create, update }) => {
        const ep = where?.endpoint || create?.endpoint
        const bor = pushObunalar.get(ep)
        if (bor) {
          Object.assign(bor, klon(update), { updatedAt: new Date() })
          return klon(bor)
        }
        const yangi = {
          id: `po_${pushObunalar.size + 1}`,
          faol: true,
          xatoSoni: 0,
          updatedAt: new Date(),
          ...klon(create),
        }
        pushObunalar.set(ep, yangi)
        return klon(yangi)
      },
      findMany: async ({ where } = {}) =>
        [...pushObunalar.values()]
          .filter((p) => (!where?.userId || p.userId === where.userId) && (where?.faol === undefined || Boolean(p.faol) === Boolean(where.faol)))
          .map(klon),
      updateMany: async ({ where, data }) => {
        let count = 0
        for (const p of pushObunalar.values()) {
          if (where?.userId && p.userId !== where.userId) continue
          if (where?.endpoint && p.endpoint !== where.endpoint) continue
          if (where?.id?.in && !where.id.in.includes(p.id)) continue
          Object.assign(p, klon(data), { updatedAt: new Date() })
          count += 1
        }
        return { count }
      },
      count: async ({ where } = {}) =>
        [...pushObunalar.values()].filter(
          (p) => (!where?.userId || p.userId === where.userId) && (where?.faol === undefined || Boolean(p.faol) === Boolean(where.faol)),
        ).length,
    },
    ilovaEslatmaLog: {
      create: async ({ data }) => {
        const row = { id: `elog_${eslatmaLoglar.length + 1}`, ...klon(data) }
        eslatmaLoglar.push(row)
        return klon(row)
      },
      update: async ({ where, data }) => ({ id: where?.id, ...klon(data) }),
      delete: async () => null,
    },
    user: {
      findUnique: async ({ where }) => {
        const u = users.get(where?.id)
        if (!u) return null
        const copy = klon(u)
        copy.kursAzoliklar = [...azoliklar.values()]
          .filter((a) => a.userId === u.id && a.holat === 'faol')
          .map((a) => ({ ...klon(a), kurs: klon(kurslar.get(a.kursId) || { faol: true }) }))
        const faolPush = [...pushObunalar.values()].filter((p) => p.userId === u.id && p.faol)
        copy.ilovaPushObunalar = faolPush.map(klon)
        copy._count = { certificates: 0, achievements: 0, ilovaPushObunalar: faolPush.length || u.pushSoni || 0 }
        return copy
      },
      update: async ({ where, data }) => {
        const u = users.get(where?.id)
        if (!u) throw new Error('User topilmadi')
        for (const [k, v] of Object.entries(data || {})) {
          if (v && typeof v === 'object' && typeof v.increment === 'number') {
            u[k] = (Number(u[k]) || 0) + v.increment
          } else {
            u[k] = klon(v)
          }
        }
        return klon(u)
      },
      findFirst: async ({ where }) => {
        for (const u of users.values()) {
          if (where?.ilovaSinovTgChatId && u.ilovaSinovTgChatId !== where.ilovaSinovTgChatId) continue
          if (where?.id?.not && u.id === where.id.not) continue
          return klon(u)
        }
        return null
      },
      findMany: async ({ where } = {}) => {
        const out = []
        for (const u of users.values()) {
          if (where?.role && u.role !== where.role) continue
          if (where?.isBanned !== undefined && Boolean(u.isBanned) !== Boolean(where.isBanned)) continue
          if (where?.telegramUlanish?.isNot === null && !u.telegramUlanish) continue
          if (Array.isArray(where?.OR)) {
            const qMos = where.OR.some((sh) => {
              const q = (
                sh.username?.contains ||
                sh.fullName?.contains ||
                sh.email?.contains ||
                sh.telegramUlanish?.username?.contains ||
                ''
              ).toLowerCase()
              if (!q) return false
              return (
                String(u.username || '').toLowerCase().includes(q) ||
                String(u.fullName || '').toLowerCase().includes(q) ||
                String(u.email || '').toLowerCase().includes(q) ||
                String(u.telegramUlanish?.username || '').toLowerCase().includes(q)
              )
            })
            if (!qMos) continue
          }
          const copy = klon(u)
          if (where && !where.role) {
            copy.kursAzoliklar = [...azoliklar.values()]
              .filter((a) => a.userId === u.id && azolikMosmi(a, { holat: 'faol', manba: { not: 'trial' }, OR: [{ tugashAt: null }, { tugashAt: { gt: new Date() } }] }))
              .map(klon)
          }
          out.push(copy)
        }
        return out
      },
      updateMany: async ({ where, data }) => {
        const u = users.get(where?.id)
        if (!u) return { count: 0 }
        if ('ilovaSinovBoshlandiAt' in where && where.ilovaSinovBoshlandiAt === null && u.ilovaSinovBoshlandiAt !== null) {
          return { count: 0 }
        }
        if (data.ilovaSinovTgChatId) {
          for (const other of users.values()) {
            if (other.id !== u.id && other.ilovaSinovTgChatId === data.ilovaSinovTgChatId) {
              const err = new Error('Unique constraint failed on ilovaSinovTgChatId')
              err.code = 'P2002'
              throw err
            }
          }
        }
        Object.assign(u, klon(data))
        return { count: 1 }
      },
    },
    kurs: {
      createMany: async () => ({ count: 0 }),
      create: async ({ data }) => ({ id: `k_auto_${Date.now()}`, ...klon(data) }),
      update: async ({ where, data }) => {
        const k = kurslar.get(where.id)
        if (k) Object.assign(k, klon(data))
        return klon(k)
      },
      findUnique: async ({ where }) => {
        if (where?.id) return klon(kurslar.get(where.id) || null)
        if (where?.slug) {
          for (const k of kurslar.values()) {
            if (k.slug === where.slug) return klon(k)
          }
        }
        return null
      },
      findFirst: async ({ where }) => {
        const nomzodlar = [...kurslar.values()]
          .filter((k) => {
            if (where?.faol !== undefined && Boolean(k.faol) !== Boolean(where.faol)) return false
            if (where?.ota?.slug) {
              const ota = k.otaId ? kurslar.get(k.otaId) : null
              if (!ota || ota.slug !== where.ota.slug) return false
            }
            return true
          })
          .sort((a, b) => (a.tartib || 0) - (b.tartib || 0))
        return klon(nomzodlar[0] || null)
      },
      findMany: async ({ where } = {}) => {
        return [...kurslar.values()]
          .filter((k) => (where?.faol !== undefined ? Boolean(k.faol) === Boolean(where.faol) : true))
          .sort((a, b) => (a.tartib || 0) - (b.tartib || 0))
          .map((k) => ({ ...klon(k), _count: { testlar: 0, videolar: 0, qollanmalar: 0 } }))
      },
    },
    kursAzolik: {
      findUnique: async ({ where }) => {
        if (where?.id) {
          for (const a of azoliklar.values()) {
            if (a.id === where.id) {
              const copy = klon(a)
              copy.kurs = klon(kurslar.get(a.kursId) || null)
              return copy
            }
          }
          return null
        }
        if (where?.kursId_userId) {
          const { kursId, userId } = where.kursId_userId
          return klon(azoliklar.get(`${kursId}:${userId}`) || null)
        }
        return null
      },
      findFirst: async ({ where }) => {
        for (const a of azoliklar.values()) {
          if (azolikMosmi(a, where)) return klon(a)
        }
        return null
      },
      findMany: async ({ where } = {}) => {
        return [...azoliklar.values()]
          .filter((a) => {
            if (!azolikMosmi(a, where)) return false
            if (where?.user) {
              const u = users.get(a.userId)
              if (!u) return false
              if (where.user.isBanned !== undefined && Boolean(u.isBanned) !== Boolean(where.user.isBanned)) return false
              if (Array.isArray(where.user.role?.notIn) && where.user.role.notIn.includes(u.role)) return false
            }
            return true
          })
          .map((a) => ({ ...klon(a), user: klon(users.get(a.userId) || null) }))
      },
      upsert: async ({ where, create, update }) => {
        const { kursId, userId } = where.kursId_userId
        const kalit = `${kursId}:${userId}`
        const bor = azoliklar.get(kalit)
        if (bor) {
          Object.assign(bor, klon(update), { updatedAt: new Date() })
          return klon(bor)
        }
        const yangi = {
          id: `azo_${azoSeq++}`,
          ...klon(create),
          createdAt: new Date(),
          updatedAt: new Date(),
        }
        azoliklar.set(kalit, yangi)
        return klon(yangi)
      },
      update: async ({ where, data }) => {
        for (const a of azoliklar.values()) {
          if (a.id === where.id) {
            if (where.updatedAt && +where.updatedAt !== +a.updatedAt) {
              throw Object.assign(new Error('A’zolik o‘zgargan'), { code: 'P2025' })
            }
            Object.assign(a, klon(data), { updatedAt: data.updatedAt || new Date() })
            return klon(a)
          }
        }
        throw new Error('KursAzolik topilmadi')
      },
      delete: async ({ where }) => {
        for (const [k, a] of azoliklar.entries()) {
          if (a.id === where.id) {
            azoliklar.delete(k)
            return klon(a)
          }
        }
        return null
      },
    },
    tolov: {
      findUnique: async ({ where }) => {
        const t = tolovlar.get(where?.id)
        return tolovBoyit(t)
      },
      findFirst: async ({ where }) => {
        const mos = [...tolovlar.values()]
          .filter((t) => tolovMosmi(t, where))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        return tolovBoyit(mos[0] || null)
      },
      findMany: async ({ where = {}, take } = {}) => {
        let mos = [...tolovlar.values()]
          .filter((t) => tolovMosmi(t, where))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        if (typeof take === 'number') mos = mos.slice(0, take)
        return mos.map(tolovBoyit)
      },
      create: async ({ data }) => {
        return db._state.tolovQosh(data)
      },
      update: async ({ where, data }) => {
        const t = tolovlar.get(where.id)
        if (!t) throw new Error('Tolov topilmadi')
        Object.assign(t, klon(data), { updatedAt: new Date() })
        return tolovBoyit(t)
      },
      updateMany: async ({ where = {}, data }) => {
        let count = 0
        for (const t of tolovlar.values()) {
          if (tolovMosmi(t, where)) {
            Object.assign(t, klon(data), { updatedAt: new Date() })
            count += 1
          }
        }
        return { count }
      },
    },
    kursElon: {
      findUnique: async ({ where }) => klon(elonlar.get(where?.id) || null),
      findMany: async ({ where, include } = {}) => {
        const tasdiqUserId = include?.tasdiqlar?.where?.userId || null
        return [...elonlar.values()]
          .filter((e) => {
            if (where?.faol !== undefined && Boolean(e.faol) !== Boolean(where.faol)) return false
            if (Array.isArray(where?.OR)) {
              const orMos = where.OR.some((sh) => {
                if ('kursId' in sh && sh.kursId === null) return e.kursId === null
                if (Array.isArray(sh.kursId?.in)) return sh.kursId.in.includes(e.kursId)
                return false
              })
              if (!orMos) return false
            }
            return true
          })
          .map((e) => {
            const c = klon(e)
            c.kurs = e.kursId ? klon(kurslar.get(e.kursId) || null) : null
            const barcha = [...elonTasdiqlar].filter((k) => k.startsWith(`${e.id}:`))
            c.tasdiqlar = tasdiqUserId && elonTasdiqlar.has(`${e.id}:${tasdiqUserId}`) ? [{ id: 'et_1' }] : []
            c._count = { tasdiqlar: barcha.length }
            return c
          })
      },
    },
    kursElonTasdiq: {
      upsert: async ({ where, create }) => {
        const { elonId, userId } = where?.elonId_userId || create
        elonTasdiqlar.add(`${elonId}:${userId}`)
        return { id: `et_${elonTasdiqlar.size}`, elonId, userId }
      },
    },
    kursSavolBank: {
      findFirst: async ({ where }) => {
        for (const b of savolBanklar.values()) {
          if (where?.id && b.id !== where.id) continue
          if (where?.kursId && b.kursId !== where.kursId) continue
          if (where?.darsRaqam !== undefined && Number(b.darsRaqam) !== Number(where.darsRaqam)) continue
          if (where?.faol !== undefined && Boolean(b.faol) !== Boolean(where.faol)) continue
          return klon(b)
        }
        return null
      },
      findMany: async ({ where } = {}) => {
        return [...savolBanklar.values()]
          .filter((b) => {
            if (where?.kursId) {
              if (typeof where.kursId === 'string' && b.kursId !== where.kursId) return false
              if (Array.isArray(where.kursId?.in) && !where.kursId.in.includes(b.kursId)) return false
            }
            if (where?.darsRaqam !== undefined && Number(b.darsRaqam) !== Number(where.darsRaqam)) return false
            if (where?.faol !== undefined && Boolean(b.faol) !== Boolean(where.faol)) return false
            if (Array.isArray(where?.OR)) {
              const ok = where.OR.some((sh) => {
                if (Array.isArray(sh.id?.in)) return sh.id.in.includes(b.id)
                if (sh.darsRaqam !== undefined && Number(b.darsRaqam) !== Number(sh.darsRaqam)) return false
                if (sh.faol !== undefined && Boolean(b.faol) !== Boolean(sh.faol)) return false
                return true
              })
              if (!ok) return false
            }
            return true
          })
          .map(klon)
      },
    },
    kursMavzuTest: {
      findUnique: async ({ where }) => {
        const t = mavzuTestlar.get(where?.id)
        if (!t) return null
        return { ...klon(t), kurs: klon(kurslar.get(t.kursId) || null) }
      },
      findMany: async ({ where } = {}) => {
        return [...mavzuTestlar.values()]
          .filter((t) => {
            if (where?.id?.in && !where.id.in.includes(t.id)) return false
            if (typeof where?.kursId === 'string' && t.kursId !== where.kursId) return false
            if (where?.kursId?.in && !where.kursId.in.includes(t.kursId)) return false
            if (where?.holat?.not && t.holat === where.holat.not) return false
            return true
          })
          .map((t) => ({ ...klon(t), kurs: klon(kurslar.get(t.kursId) || null) }))
      },
      update: async ({ where, data }) => {
        const t = mavzuTestlar.get(where?.id)
        if (t) Object.assign(t, klon(data))
        return klon(t)
      },
    },
    kursMavzuUrinish: {
      findUnique: async ({ where }) => {
        const u = mavzuUrinishlar.get(where?.id)
        if (!u) return null
        const t = mavzuTestlar.get(u.testId)
        return {
          ...klon(u),
          user: klon(users.get(u.userId) || null),
          test: t ? { ...klon(t), kurs: klon(kurslar.get(t.kursId) || null) } : null,
        }
      },
      findFirst: async ({ where } = {}) => {
        const mos = [...mavzuUrinishlar.values()]
          .filter((u) => {
            if (where?.testId && u.testId !== where.testId) return false
            if (where?.userId && u.userId !== where.userId) return false
            if (where?.holat && u.holat !== where.holat) return false
            if (where?.foiz?.gte !== undefined && Number(u.foiz) < Number(where.foiz.gte)) return false
            return true
          })
          .sort((a, b) => (b.urinishRaqami || 0) - (a.urinishRaqami || 0))
        return klon(mos[0] || null)
      },
      findMany: async ({ where, distinct } = {}) => {
        const qatorlar = [...mavzuUrinishlar.values()]
          .filter((u) => {
            if (typeof where?.testId === 'string' && u.testId !== where.testId) return false
            if (where?.testId?.in && !where.testId.in.includes(u.testId)) return false
            if (where?.userId && u.userId !== where.userId) return false
            if (where?.holat && u.holat !== where.holat) return false
            if (where?.urinishRaqami !== undefined && u.urinishRaqami !== where.urinishRaqami) return false
            if (where?.mukofotTekshirildi !== undefined && Boolean(u.mukofotTekshirildi) !== Boolean(where.mukofotTekshirildi)) return false
            if (where?.yakunlanganVaqt?.not === null && !u.yakunlanganVaqt) return false
            if (where?.yakunlanganVaqt?.lte && (!u.yakunlanganVaqt || new Date(u.yakunlanganVaqt) > new Date(where.yakunlanganVaqt.lte))) return false
            if (where?.user) {
              const usr = users.get(u.userId)
              if (!usr) return false
              if (where.user.role?.notIn && where.user.role.notIn.includes(usr.role)) return false
              if (where.user.role?.in && !where.user.role.in.includes(usr.role)) return false
              if (where.user.isBanned !== undefined && Boolean(usr.isBanned) !== Boolean(where.user.isBanned)) return false
            }
            if (where?.test?.kursId?.in) {
              const t = mavzuTestlar.get(u.testId)
              if (!t || !where.test.kursId.in.includes(t.kursId)) return false
              if (where.test.holat?.not && t.holat === where.test.holat.not) return false
            }
            return true
          })
          .map((u) => ({ ...klon(u), user: klon(users.get(u.userId) || null) }))
        if (Array.isArray(distinct) && distinct.includes('testId')) {
          const korildi = new Set()
          return qatorlar.filter((q) => {
            if (korildi.has(q.testId)) return false
            korildi.add(q.testId)
            return true
          })
        }
        return qatorlar
      },
      create: async ({ data }) => {
        const id = data.id || `ur_${urinishSeq++}`
        const row = {
          id,
          holat: 'jarayonda',
          ball: 0,
          foiz: 0,
          sarflanganSoniya: 0,
          yakunlandiXP: 0,
          mukofotTekshirildi: false,
          boshlanganVaqt: new Date(),
          yakunlanganVaqt: null,
          ...klon(data),
        }
        mavzuUrinishlar.set(id, row)
        return klon(row)
      },
      updateMany: async ({ where, data }) => {
        let count = 0
        for (const u of mavzuUrinishlar.values()) {
          if (where?.OR?.some(x => x.javoblar) && !where.OR.some(x =>
            JSON.stringify(x.javoblar.equals) === JSON.stringify(u.javoblar))) continue
          if (typeof where?.id === 'string' && u.id !== where.id) continue
          if (Array.isArray(where?.id?.in) && !where.id.in.includes(u.id)) continue
          if (where?.testId && u.testId !== where.testId) continue
          if (where?.holat && u.holat !== where.holat) continue
          if (where?.urinishRaqami !== undefined && u.urinishRaqami !== where.urinishRaqami) continue
          if (where?.mukofotTekshirildi !== undefined && Boolean(u.mukofotTekshirildi) !== Boolean(where.mukofotTekshirildi)) continue
          if (where?.yakunlanganVaqt?.lte && (!u.yakunlanganVaqt || new Date(u.yakunlanganVaqt) > new Date(where.yakunlanganVaqt.lte))) continue
          Object.assign(u, klon(data))
          count += 1
        }
        return { count }
      },
      count: async ({ where } = {}) =>
        [...mavzuUrinishlar.values()].filter((u) => (!where?.userId || u.userId === where.userId) && (!where?.holat || u.holat === where.holat)).length,
      aggregate: async ({ where } = {}) => {
        let sum = 0
        for (const u of mavzuUrinishlar.values()) {
          if (where?.userId && u.userId !== where.userId) continue
          sum += Number(u.yakunlandiXP) || 0
        }
        return { _sum: { yakunlandiXP: sum } }
      },
    },
    kursTopMukofot: {
      findUnique: async ({ where }) => {
        const k = where?.testId_userId
        if (!k) return null
        for (const m of topMukofotlar.values()) {
          if (m.testId === k.testId && m.userId === k.userId) return klon(m)
        }
        return null
      },
      findMany: async ({ where } = {}) => {
        return [...topMukofotlar.values()]
          .filter((m) => {
            if (typeof where?.testId === 'string' && m.testId !== where.testId) return false
            if (Array.isArray(where?.testId?.in) && !where.testId.in.includes(m.testId)) return false
            if (where?.userId && m.userId !== where.userId) return false
            if (where?.test?.kursId?.in) {
              const t = mavzuTestlar.get(m.testId)
              if (!t || !where.test.kursId.in.includes(t.kursId)) return false
              if (where.test.holat?.not && t.holat === where.test.holat.not) return false
            }
            if (where?.user) {
              const usr = users.get(m.userId)
              if (!usr) return false
              if (where.user.role?.notIn && where.user.role.notIn.includes(usr.role)) return false
              if (where.user.isBanned !== undefined && Boolean(usr.isBanned) !== Boolean(where.user.isBanned)) return false
            }
            return true
          })
          .map((m) => ({ ...klon(m), user: klon(users.get(m.userId) || null) }))
      },
      create: async ({ data }) => {
        for (const m of topMukofotlar.values()) {
          if (m.testId === data.testId && m.userId === data.userId) {
            const err = new Error('Unique constraint failed on testId_userId')
            err.code = 'P2002'
            throw err
          }
        }
        const id = data.id || `tm_${mukofotSeq++}`
        const row = { id, olinganVaqt: new Date(), ...klon(data) }
        topMukofotlar.set(id, row)
        return klon(row)
      },
      aggregate: async ({ where } = {}) => {
        let sum = 0
        let cnt = 0
        for (const m of topMukofotlar.values()) {
          if (where?.userId && m.userId !== where.userId) continue
          sum += Number(m.xp) || 0
          cnt += 1
        }
        return { _sum: { xp: sum }, _count: { id: cnt } }
      },
    },
    ilovaSavolBelgi: {
      findUnique: async ({ where }) => {
        const k = where?.userId_testId_savolId_turi
        if (!k) return null
        return klon(savolBelgilar.get(`${k.userId}:${k.testId}:${k.savolId}:${k.turi}`) || null)
      },
      findMany: async ({ where } = {}) =>
        [...savolBelgilar.values()].filter((b) => (!where?.userId || b.userId === where.userId)).map(klon),
      create: async ({ data }) => {
        const kalit = `${data.userId}:${data.testId}:${data.savolId}:${data.turi}`
        const row = { id: `sb_${savolBelgilar.size + 1}`, createdAt: new Date(), ...klon(data) }
        savolBelgilar.set(kalit, row)
        return klon(row)
      },
      createMany: async ({ data }) => {
        for (const d of data) {
          const kalit = `${d.userId}:${d.testId}:${d.savolId}:${d.turi}`
          if (!savolBelgilar.has(kalit)) {
            savolBelgilar.set(kalit, { id: `sb_${savolBelgilar.size + 1}`, createdAt: new Date(), ...klon(d) })
          }
        }
        return { count: data.length }
      },
      delete: async ({ where }) => {
        for (const [k, b] of savolBelgilar.entries()) {
          if (b.id === where?.id) {
            savolBelgilar.delete(k)
            return klon(b)
          }
        }
        return null
      },
      deleteMany: async ({ where }) => {
        let count = 0
        for (const [k, b] of savolBelgilar.entries()) {
          if (where?.userId && b.userId !== where.userId) continue
          if (where?.testId && b.testId !== where.testId) continue
          if (where?.turi && b.turi !== where.turi) continue
          if (typeof where?.savolId === 'string' && b.savolId !== where.savolId) continue
          if (where?.savolId?.in && !where.savolId.in.includes(b.savolId)) continue
          savolBelgilar.delete(k)
          count += 1
        }
        return { count }
      },
    },
    ilovaSavolShikoyat: {
      findFirst: async ({ where }) => {
        for (const sh of savolShikoyatlar.values()) {
          if (where?.userId && sh.userId !== where.userId) continue
          if (where?.testId && sh.testId !== where.testId) continue
          if (where?.savolId && sh.savolId !== where.savolId) continue
          if (where?.holat && sh.holat !== where.holat) continue
          return klon(sh)
        }
        return null
      },
      count: async ({ where } = {}) =>
        [...savolShikoyatlar.values()].filter((sh) => !where?.userId || sh.userId === where.userId).length,
      create: async ({ data }) => {
        const id = `shk_${shikoyatSeq++}`
        const row = { id, holat: 'yangi', createdAt: new Date(), ...klon(data) }
        savolShikoyatlar.set(id, row)
        return klon(row)
      },
    },
    kursDuel: {
      findUnique: async ({ where }) => {
        let d = where?.id ? duellar.get(where.id) : null
        if (!d && where?.kod) {
          d = [...duellar.values()].find((x) => x.kod === where.kod) || null
        }
        if (!d) return null
        return {
          ...klon(d),
          kurs: klon(kurslar.get(d.kursId) || null),
          birinchiUser: klon(users.get(d.birinchiUserId) || null),
          ikkinchiUser: d.ikkinchiUserId ? klon(users.get(d.ikkinchiUserId) || null) : null,
        }
      },
      findFirst: async ({ where } = {}) => {
        const duelMos = (d, w = {}) => {
          if (w.holat && d.holat !== w.holat) return false
          if (w.birinchiUserId && d.birinchiUserId !== w.birinchiUserId) return false
          if (w.ikkinchiUserId && d.ikkinchiUserId !== w.ikkinchiUserId) return false
          if (w.createdAt?.gte && new Date(d.createdAt) < new Date(w.createdAt.gte)) return false
          if (w.boshlanganAt?.gte && (!d.boshlanganAt || new Date(d.boshlanganAt) < new Date(w.boshlanganAt.gte))) return false
          if (Array.isArray(w.OR) && !w.OR.some((s) => duelMos(d, s))) return false
          if (Array.isArray(w.AND) && !w.AND.every((s) => duelMos(d, s))) return false
          return true
        }
        const mos = [...duellar.values()]
          .filter((d) => duelMos(d, where))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        return mos[0] ? klon(mos[0]) : null
      },
      findMany: async ({ where } = {}) => {
        return [...duellar.values()]
          .filter((d) => {
            if (where?.holat && d.holat !== where.holat) return false
            if (typeof where?.golibUserId === 'string' && d.golibUserId !== where.golibUserId) return false
            if (where?.golibUserId?.not === null && d.golibUserId === null) return false
            if (where?.berilganXp?.gt !== undefined && Number(d.berilganXp || 0) <= Number(where.berilganXp.gt)) return false
            if (where?.yakunlanganAt?.gte && (!d.yakunlanganAt || new Date(d.yakunlanganAt) < new Date(where.yakunlanganAt.gte))) return false
            if (where?.yakunlanganAt?.lt && (!d.yakunlanganAt || new Date(d.yakunlanganAt) >= new Date(where.yakunlanganAt.lt))) return false
            if (Array.isArray(where?.kursId?.in) && !where.kursId.in.includes(d.kursId)) return false
            if (Array.isArray(where?.OR)) {
              const ok = where.OR.some((s) => (s.birinchiUserId && d.birinchiUserId === s.birinchiUserId) || (s.ikkinchiUserId && d.ikkinchiUserId === s.ikkinchiUserId))
              if (!ok) return false
            }
            return true
          })
          .sort((a, b) => new Date(b.yakunlanganAt || b.createdAt).getTime() - new Date(a.yakunlanganAt || a.createdAt).getTime())
          .map((d) => ({
            ...klon(d),
            kurs: klon(kurslar.get(d.kursId) || null),
            birinchiUser: klon(users.get(d.birinchiUserId) || null),
            ikkinchiUser: d.ikkinchiUserId ? klon(users.get(d.ikkinchiUserId) || null) : null,
          }))
      },
      count: async ({ where } = {}) => {
        return [...duellar.values()].filter((d) => {
          if (where?.holat && d.holat !== where.holat) return false
          if (where?.golibUserId && d.golibUserId !== where.golibUserId) return false
          if (where?.berilganXp?.gt !== undefined && Number(d.berilganXp || 0) <= Number(where.berilganXp.gt)) return false
          if (where?.yakunlanganAt?.gte && (!d.yakunlanganAt || new Date(d.yakunlanganAt) < new Date(where.yakunlanganAt.gte))) return false
          return true
        }).length
      },
      create: async ({ data }) => {
        const id = data.id || `duel_${duelSeq++}`
        const row = {
          id,
          birinchiBall: 0,
          ikkinchiBall: 0,
          birinchiSoniya: 0,
          ikkinchiSoniya: 0,
          birinchiJavoblar: {},
          ikkinchiJavoblar: {},
          joriyIndeks: 0,
          golibUserId: null,
          berilganXp: 0,
          createdAt: new Date(),
          ...klon(data),
        }
        duellar.set(id, row)
        return klon(row)
      },
      update: async ({ where, data }) => {
        const d = duellar.get(where?.id)
        if (!d) throw new Error('Duel topilmadi')
        Object.assign(d, klon(data))
        return klon(d)
      },
      updateMany: async ({ where, data }) => {
        let count = 0
        for (const d of duellar.values()) {
          if (where?.id && d.id !== where.id) continue
          if (where?.holat && d.holat !== where.holat) continue
          if (where?.joriyIndeks !== undefined && d.joriyIndeks !== where.joriyIndeks) continue
          Object.assign(d, klon(data))
          count += 1
        }
        return { count }
      },
      aggregate: async ({ where } = {}) => {
        let sum = 0
        let cnt = 0
        for (const d of duellar.values()) {
          if (where?.golibUserId && d.golibUserId !== where.golibUserId) continue
          sum += Number(d.berilganXp) || 0
          cnt += 1
        }
        return { _sum: { berilganXp: sum }, _count: { id: cnt } }
      },
    },
    ilovaKirishKod: {
      findUnique: async ({ where }) => {
        for (const k of kirishKodlar.values()) {
          if ((where?.id && k.id === where.id) || (where?.token && k.token === where.token)) return klon(k)
        }
        return null
      },
      findFirst: async ({ where } = {}) => {
        const mos = [...kirishKodlar.values()]
          .filter((k) => {
            if (where?.token && k.token !== where.token) return false
            if (typeof where?.turi === 'string' && k.turi !== where.turi) return false
            if (where?.turi?.in && !where.turi.in.includes(k.turi)) return false
            if (where?.kod && k.kod !== where.kod) return false
            if (where?.holat && k.holat !== where.holat) return false
            if (where?.tugashVaqti?.gt && new Date(k.tugashVaqti) <= new Date(where.tugashVaqti.gt)) return false
            return true
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        return mos[0] ? klon(mos[0]) : null
      },
      create: async ({ data }) => {
        const id = data.id || `kod_${kodSeq++}`
        const row = { id, userId: null, createdAt: new Date(), ...klon(data) }
        kirishKodlar.set(id, row)
        return klon(row)
      },
      update: async ({ where, data }) => {
        for (const k of kirishKodlar.values()) {
          if ((where?.id && k.id === where.id) || (where?.token && k.token === where.token)) {
            Object.assign(k, klon(data))
            return klon(k)
          }
        }
        throw new Error('ilovaKirishKod topilmadi')
      },
      updateMany: async ({ where, data }) => {
        let count = 0
        for (const k of kirishKodlar.values()) {
          if (where?.id && k.id !== where.id) continue
          if (where?.token && k.token !== where.token) continue
          if (where?.turi && k.turi !== where.turi) continue
          if (typeof where?.holat === 'string' && k.holat !== where.holat) continue
          if (where?.holat?.in && !where.holat.in.includes(k.holat)) continue
          if (Array.isArray(where?.OR)) {
            const mosOr = where.OR.some(
              (q) => (q.userId && k.userId === q.userId) || (q.chatId && k.chatId === q.chatId),
            )
            if (!mosOr) continue
          }
          if (where?.userId?.not === null && k.userId === null) continue
          if (where?.tugashVaqti?.gt && new Date(k.tugashVaqti) <= new Date(where.tugashVaqti.gt)) continue
          Object.assign(k, klon(data))
          count += 1
        }
        return { count }
      },
    },
    $queryRaw: async () => [],
    kursVideo: {
      findMany: async ({ where } = {}) => {
        return videolar
          .filter((v) => {
            if (where?.kursId?.in && !where.kursId.in.includes(v.kursId)) return false
            if (typeof where?.kursId === 'string' && v.kursId !== where.kursId) return false
            return true
          })
          .map((v) => ({ ...klon(v), kurs: klon(kurslar.get(v.kursId)) }))
      },
      findUnique: async ({ where }) => {
        const v = videolar.find((x) => x.id === where?.id)
        if (!v) return null
        return { ...klon(v), kurs: klon(kurslar.get(v.kursId)) }
      },
    },
    kursVideoKorish: {
      findMany: async ({ where } = {}) =>
        [...videoKorishlar.values()].filter((k) => (!where?.userId ? true : k.userId === where.userId)).map(klon),
      findUnique: async ({ where }) => {
        const { videoId, userId } = where?.videoId_userId || {}
        return klon(videoKorishlar.get(`${videoId}:${userId}`) || null)
      },
      upsert: async ({ where, create, update }) => {
        const { videoId, userId } = where.videoId_userId
        const kalit = `${videoId}:${userId}`
        const bor = videoKorishlar.get(kalit)
        if (bor) {
          Object.assign(bor, klon(update))
          return klon(bor)
        }
        const yangi = { id: `vk_${videoKorishlar.size + 1}`, maxSoniya: 0, yigilganSoniya: 0, tugallandi: false, ...klon(create) }
        videoKorishlar.set(kalit, yangi)
        return klon(yangi)
      },
    },
    kursQollanma: { findMany: async () => [] },
    kursQollanmaOqish: { findMany: async () => [] },
    kursMasalaToplam: { findMany: async () => [] },
    kursMasalaTopshiriq: { findMany: async () => [], count: async () => 0 },
    kursAudio: {
      findMany: async ({ where } = {}) => {
        return audiolar
          .filter((a) => (!where?.kursId?.in ? true : where.kursId.in.includes(a.kursId)))
          .map((a) => ({ ...klon(a), kurs: klon(kurslar.get(a.kursId)) }))
      },
      findUnique: async ({ where }) => {
        const a = audiolar.find((x) => x.id === where?.id)
        if (!a) return null
        return { ...klon(a), kurs: klon(kurslar.get(a.kursId)) }
      },
    },
    kursAudioTinglash: {
      findMany: async ({ where } = {}) =>
        [...audioTinglashlar.values()].filter((t) => (!where?.userId ? true : t.userId === where.userId)).map(klon),
      findUnique: async ({ where }) => {
        const { audioId, userId } = where?.audioId_userId || {}
        return klon(audioTinglashlar.get(`${audioId}:${userId}`) || null)
      },
      upsert: async ({ where, create, update }) => {
        const { audioId, userId } = where.audioId_userId
        const kalit = `${audioId}:${userId}`
        const bor = audioTinglashlar.get(kalit)
        if (bor) {
          Object.assign(bor, klon(update))
          return klon(bor)
        }
        const yangi = { id: `at_${audioTinglashlar.size + 1}`, ...klon(create) }
        audioTinglashlar.set(kalit, yangi)
        return klon(yangi)
      },
    },
    notification: { create: async () => ({ id: 'notif_1' }) },
    dailyActivity: { upsert: async () => ({ id: 'da_1' }) },
    $transaction: async (fn) => (Array.isArray(fn) ? Promise.all(fn) : fn(db)),
  }

  return db
}

describe('B1–B5 va Qo‘lda To‘lov / Kursga Qo‘shish Chuqur Auditi', () => {
  const aslFetch = globalThis.fetch
  const aslGemini = process.env.GEMINI_API_KEY
  const aslAnthropic = process.env.ANTHROPIC_API_KEY
  const aslTgToken = process.env.TELEGRAM_BOT_TOKEN
  const aslTgSir = process.env.TELEGRAM_WEBHOOK_SIR
  const aslVapidPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const aslVapidPriv = process.env.VAPID_PRIVATE_KEY

  beforeEach(() => {
    resetMocks()
    delete process.env.GEMINI_API_KEY
    process.env.ANTHROPIC_API_KEY = 'test-sandbox-anthropic'
  })

  afterEach(() => {
    globalThis.fetch = aslFetch
    if (aslGemini === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = aslGemini
    if (aslAnthropic === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = aslAnthropic
    if (aslTgToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN
    else process.env.TELEGRAM_BOT_TOKEN = aslTgToken
    if (aslTgSir === undefined) delete process.env.TELEGRAM_WEBHOOK_SIR
    else process.env.TELEGRAM_WEBHOOK_SIR = aslTgSir
    if (aslVapidPub === undefined) delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    else process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = aslVapidPub
    if (aslVapidPriv === undefined) delete process.env.VAPID_PRIVATE_KEY
    else process.env.VAPID_PRIVATE_KEY = aslVapidPriv
  })

  test('B3 + Admin qo‘lda to‘lov va qo‘lda kursga qo‘shish: 15+ yozuvdan keyin ham kutilayotgan chek topiladi, parallel POST dublikat ochmaydi, rad/qayta topshirish va Telegram 1-klik ishlaydi', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    // B11. Aloqa mavjudligidan qat’i nazar kartasiz buyurtma ochilmaydi.
    const asl = { ...db._state.sozlama }
    const oldin = db._state.tolovlar.size
    for (const tgAloqaUrl of [null, 'https://t.me/example']) {
      Object.assign(db._state.sozlama, { tgAloqaUrl, tolovKartaRaqam: '   ' })
      const url = 'https://www.jdakimyo.uz/api/ilova/kurs/tolov'
      const get = await (await tolovRoute.GET(sorovYasa(url + '?kursId=kurs_a'))).json()
      assert.equal(get.karta.tgAloqaUrl, tgAloqaUrl)
      const res = await tolovRoute.POST(sorovYasa(url, { method: 'POST',
        headers: { 'content-type': 'application/json' }, body: { kursId: 'kurs_a' } }))
      assert.equal(res.status, 400)
      assert.equal(db._state.tolovlar.size, oldin)
    }
    Object.assign(db._state.sozlama, asl)

    // 1. A kursida buyurtma ochib, chek yuklaymiz (va createdAt ni 5 soat oldinga suramiz — qo'lda tekshiruv kechikkan holat!)
    const ordARes = await tolovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { kursId: 'kurs_a' },
      }),
    )
    assert.equal(ordARes.status, 200)
    const ordAJson = await ordARes.json()
    const tolovAId = ordAJson.tolov.id

    const fdChek = new FormData()
    fdChek.append('tolovId', tolovAId)
    fdChek.append('file', pngFaylYasa(3000, 11))
    const chekRes = await tolovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
        method: 'POST',
        headers: { 'content-type': 'multipart/form-data; boundary=chekB' },
        formData: fdChek,
      }),
    )
    assert.equal(chekRes.status, 200)
    db._state.tolovlar.get(tolovAId).createdAt = new Date(Date.now() - 5 * 3600_000)

    // 2. Boshqa kurslarga undan keyin 18 ta yangi yozuv qo'shamiz
    for (let i = 1; i <= 18; i += 1) {
      db._state.tolovQosh({
        userId: 'u_talaba1',
        kursId: i % 2 === 0 ? 'kurs_b' : 'kurs_c',
        holat: 'bekor',
        adminIzoh: '[ichki] Eski qoralama',
        createdAt: new Date(Date.now() - (20 - i) * 60_000),
      })
    }

    // 3. Filtrsiz GET ham, ?kursId=kurs_a GET ham A kursining kutilayotgan chekini topishi shart!
    const getUmumiy = await (await tolovRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov'))).json()
    const topilganA = getUmumiy.tolovlar.find((t) => t.id === tolovAId)
    assert.ok(topilganA, '18 ta yangi yozuvdan keyin ham A kursining kutilayotgan cheki tushib qolmasligi shart!')
    assert.equal(topilganA.chekYuklangan, true)
    assert.equal(topilganA.keyingiAmal, 'tasdiq_kutish')
    // Bekor yozuvlardagi [ichki] adminIzoh talabaga sizmasligi shart
    const bekorYozuv = getUmumiy.tolovlar.find((t) => t.holat === 'bekor')
    assert.equal(bekorYozuv.adminIzoh, null)

    const getKursA = await (
      await tolovRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov?kursId=kurs_a'))
    ).json()
    assert.equal(getKursA.joriyTolov?.id, tolovAId)
    assert.equal(getKursA.joriyTolov?.keyingiAmal, 'tasdiq_kutish')

    // Begona talaba ?kursId=kurs_a so'rasa u_talaba1 chekini ko'ra olmaydi
    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const begonaGet = await (
      await tolovRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov?kursId=kurs_a'))
    ).json()
    assert.equal(begonaGet.joriyTolov, null)
    assert.equal(begonaGet.tolovlar.length, 0)

    // 4. Chek yuklangan A kursiga qayta POST va B kursiga 2 ta PARALLEL POST -> dublikat buyurtma ochilmaydi!
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const qaytaPostA = await (
      await tolovRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { kursId: 'kurs_a' },
        }),
      )
    ).json()
    assert.equal(qaytaPostA.tolov.id, tolovAId, 'Cheki yuklangan kutilayotgan kursga ikkinchi buyurtma ochilmasligi shart!')
    assert.equal(qaytaPostA.mavjudBuyurtma, true)
    assert.equal(qaytaPostA.tolov.chekYuklangan, true)

    const [parB1, parB2] = await Promise.all([
      tolovRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { kursId: 'kurs_b' },
        }),
      ),
      tolovRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { kursId: 'kurs_b' },
        }),
      ),
    ])
    const b1Json = await parB1.json()
    const b2Json = await parB2.json()
    assert.equal(b1Json.tolov.id, b2Json.tolov.id, 'Parallel so‘rovlar bitta faol buyurtma qaytarishi shart!')

    // 5. Admin ro'yxatida 110 ta 'bekor' yozuv bo'lsa ham 'kutilmoqda' chek 1-o'rinda turadi!
    for (let i = 0; i < 95; i += 1) {
      db._state.tolovQosh({ userId: 'u_talaba2', kursId: 'kurs_c', holat: 'bekor' })
    }
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const adminList = await (
      await adminTolovRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/tolov'))
    ).json()
    assert.equal(adminList.tolovlar[0].id, tolovAId, 'Chek yuklangan kutilmoqda to‘lov admin ro‘yxatida 1-o‘rinda chiqishi shart!')

    // 6. Admin rad etadi (avval ichki izoh bilan B kursni, ommaviy sabab bilan A kursni) va qayta topshirish ishlaydi
    const adminHeaders = {
      'content-type': 'application/json',
      origin: 'https://www.jdakimyo.uz',
      host: 'www.jdakimyo.uz',
    }
    await adminTolovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/tolov', {
        method: 'POST',
        headers: adminHeaders,
        body: { tolovId: b1Json.tolov.id, qaror: 'rad', izoh: '[ichki] Shubhali skrinshot' },
      }),
    )
    await adminTolovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/tolov', {
        method: 'POST',
        headers: adminHeaders,
        body: { tolovId: tolovAId, qaror: 'rad', izoh: 'Chek summasi noyob summaga mos kelmadi.' },
      }),
    )

    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const radB = await (await tolovRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov?kursId=kurs_b'))).json()
    assert.equal(radB.joriyTolov.adminIzoh, null, 'Ichki adminIzoh o‘quvchiga ko‘rinmasligi shart!')
    assert.equal(radB.joriyTolov.keyingiAmal, 'qayta_urinish')
    assert.equal(radB.joriyTolov.qaytaTopshirishMumkin, true)

    const radA = await (await tolovRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov?kursId=kurs_a'))).json()
    assert.equal(radA.joriyTolov.oquvchiSabab, 'Chek summasi noyob summaga mos kelmadi.')
    assert.equal(radA.joriyTolov.keyingiAmal, 'qayta_urinish')

    // Rad etilgach qayta buyurtma + yangi chek topshirish ishlaydi
    const yangiOrdA = await (
      await tolovRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { kursId: 'kurs_a' },
        }),
      )
    ).json()
    assert.notEqual(yangiOrdA.tolov.id, tolovAId)
    const fdChek2 = new FormData()
    fdChek2.append('tolovId', yangiOrdA.tolov.id)
    fdChek2.append('file', pngFaylYasa(3000, 12))
    const chek2Res = await tolovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
        method: 'POST',
        headers: { 'content-type': 'multipart/form-data; boundary=chekB2' },
        formData: fdChek2,
      }),
    )
    assert.equal(chek2Res.status, 200)

    // 7. Superadmin Telegram 1-klik tugmasi (sayt:tolov:ok:<id>) orqali tasdiqlaydi (xabarniTahrirla ReferenceError siz!)
    mockState.telegramConfigured = true
    process.env.TELEGRAM_BOT_TOKEN = 'test-tg-token'
    process.env.TELEGRAM_WEBHOOK_SIR = 'test-tg-secret'
    const tgRes = await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          callback_query: {
            id: 'cb_1',
            from: { id: 900999 },
            data: `sayt:tolov:ok:${yangiOrdA.tolov.id}`,
            message: { message_id: 77, text: 'Yangi chek <Talaba>', chat: { id: 900999, type: 'private' } },
          },
        },
      }),
    )
    assert.equal(tgRes.status, 200)
    const tgTahrir = mockState.sentTelegram.find((x) => x.turi === 'tahrir')
    assert.ok(tgTahrir, 'Telegram xabaridagi inline tugmalar xabarniTahrirla orqali yangilanishi shart!')
    assert.ok(tgTahrir.matn.includes('TASDIQLANDI') && tgTahrir.matn.includes('&lt;Talaba&gt;'))

    const ochilganAzolik = db._state.azoliklar.get('kurs_a:u_talaba1')
    assert.ok(ochilganAzolik, 'Tasdiqdan keyin aynan kurs_a ochilishi shart')
    assert.equal(ochilganAzolik.holat, 'faol')
    assert.equal( db._state.azoliklar.get('kurs_b:u_talaba1'), undefined, 'Boshqa kurs ochilib ketmasligi shart')
    const birinchiTugashMs = new Date(ochilganAzolik.tugashAt).getTime()

    // Takroriy tasdiq (admin paneldan ikkinchi marta bosish) muddatni ikkinchi marta uzaytirmaydi!
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const takrorTasdiq = await adminTolovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/tolov', {
        method: 'POST',
        headers: adminHeaders,
        body: { tolovId: yangiOrdA.tolov.id, qaror: 'tasdiqlash' },
      }),
    )
    assert.equal(takrorTasdiq.status, 400)
    assert.equal(new Date(db._state.azoliklar.get('kurs_a:u_talaba1').tugashAt).getTime(), birinchiTugashMs)

    // Faol obunasi bor o'quvchiga o'sha kurs uchun yangi to'lov ochilmaydi (409 allaqachonOchiq)
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const qaytaOchiqKurs = await tolovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { kursId: 'kurs_a' },
      }),
    )
    assert.equal(qaytaOchiqKurs.status, 409)

    // 8. Admin o'quvchini qo'lda kursga biriktirishi (azo_qosh) va muddati o'tgan a'zolikni qayta faollashtirishi (azo_holat)
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const azoQoshRes = await adminKursRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs', {
        method: 'POST',
        headers: adminHeaders,
        body: { turi: 'azo_qosh', kursId: 'kurs_b', userId: 'u_talaba2', obunaKun: 45, izoh: 'Naqd to‘lov qabul qilindi' },
      }),
    )
    assert.equal(azoQoshRes.status, 200)
    const t2Azolik = db._state.azoliklar.get('kurs_b:u_talaba2')
    assert.equal(t2Azolik.manba, 'admin')
    const qolganKun = Math.round((new Date(t2Azolik.tugashAt).getTime() - Date.now()) / 86400_000)
    assert.equal(qolganKun, 45)

    // Muddati o'tib qolgan nofaol a'zolikda "Faollashtirish" bosilsa muddat kelajakka yangilanadi
    t2Azolik.holat = 'nofaol'
    t2Azolik.tugashAt = new Date(Date.now() - 86400_000)
    const faolRes = await adminKursRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs', {
        method: 'POST',
        headers: adminHeaders,
        body: { turi: 'azo_holat', id: t2Azolik.id, holat: 'faol' },
      }),
    )
    assert.equal(faolRes.status, 200)
    assert.ok(new Date(db._state.azoliklar.get('kurs_b:u_talaba2').tugashAt).getTime() > Date.now())
  })

  test('B1 + B2: Sinov kursini oldindan ko‘rsatish, Organikaga sarflanib ketmasligi, parallel bitta sinov va 6-holatli Telegram/kirish matritsasi', async () => {
    const db = yaratToLiqIlovaMock({ sinovKun: 5, sinovDarsSoni: 4 })
    mockState.prisma = db

    // [B2-1] Yangi hisob, Telegram ulanmagan -> asosiy sahifa ochiq (kirishRuxsati: true), sabab: tg_ulanmagan, lekin taklif kursi aniq!
    mockState.session = { user: { id: 'u_yangi', role: 'student' } }
    const h1 = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(h1.kirishRuxsati, true)
    assert.equal(h1.obunaliRuxsat, false)
    assert.equal(h1.sinovHuquqi.mumkin, false)
    assert.equal(h1.sinovHuquqi.sabab, 'tg_ulanmagan')
    assert.equal(h1.sinovHuquqi.kursId, 'kurs_a')
    assert.equal(h1.sinovHuquqi.kursSlug, 'kimyo-0-dan-1-chorak')
    assert.equal(h1.sinovHuquqi.kursNomi, 'Kimyo 0 dan — 1-chorak')
    assert.equal(h1.sinovHuquqi.sinovKun, 5)
    assert.equal(h1.sinovHuquqi.sinovDarsSoni, 4)

    // [B2-2] Telegram endi ulandi -> holat qayta so'ralganda mumkin: true, lekin foydalanuvchi boshlamaguncha kurs yopiq!
    db._state.users.get('u_yangi').telegramUlanish = { chatId: '777888', username: 'yangi_tg', xabarlar: true }
    const h2 = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(h2.sinovHuquqi.mumkin, true)
    assert.equal(h2.sinovHuquqi.kursId, 'kurs_a')
    assert.equal(h2.obunaliRuxsat, false)
    assert.equal(h2.tekisKurslar.find((k) => k.id === 'kurs_a').ochiq, false)

    // [B1] Organik kimyo tanlangan holda sinov so'ralsa -> 409 kurs_mos_emas va bir martalik sinov KUYMAsligi shart!
    const orgSinov = await sinovRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/sinov', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { kursId: 'kurs_b' },
      }),
    )
    assert.equal(orgSinov.status, 409)
    const orgSinovJson = await orgSinov.json()
    assert.equal(orgSinovJson.sabab, 'kurs_mos_emas')
    assert.equal(db._state.users.get('u_yangi').ilovaSinovBoshlandiAt, null, 'Organikaga bosilganda bir martalik sinov kuymasligi shart!')

    // [B1] Sinov kursi vaqtincha yopiq (faol: false) bo'lsa -> sabab: kurs_yoq va 404 (sinov kuymaydi!)
    db._state.kurslar.get('kurs_a').faol = false
    const yopiqHolat = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(yopiqHolat.sinovHuquqi.mumkin, false)
    assert.equal(yopiqHolat.sinovHuquqi.sabab, 'kurs_yoq')
    assert.equal(yopiqHolat.sinovHuquqi.kursId, null)
    const yopiqSinov = await sinovRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/sinov', { method: 'POST' }))
    assert.equal(yopiqSinov.status, 404)
    assert.equal(db._state.users.get('u_yangi').ilovaSinovBoshlandiAt, null)
    db._state.kurslar.get('kurs_a').faol = true

    // [B1] Bir vaqtdagi 2 ta parallel POST -> faqat bittasi 200, ikkinchisi 409, va ochilgan kurs ID taklifdagiga mos!
    const [s1, s2] = await Promise.all([
      sinovRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/sinov', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { kursId: h2.sinovHuquqi.kursId },
        }),
      ),
      sinovRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/sinov', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { kursId: h2.sinovHuquqi.kursId },
        }),
      ),
    ])
    const statuslar = [s1.status, s2.status].sort((a, b) => a - b)
    assert.deepEqual(statuslar, [200, 409], 'Parallel ikkita sinov so‘rovi bitta sinov berishi shart')
    const okSinov = s1.status === 200 ? await s1.json() : await s2.json()
    assert.equal(okSinov.kursId, h2.sinovHuquqi.kursId)
    assert.equal(okSinov.sinovDarsChegarasi, 4)

    // [B2-4] Faol sinov -> kurs_a ochiq, sinovDarsChegarasi=4, tugash vaqti bor; 1-dars video ochiq (200), 5-dars video yopiq (403)!
    const hFaolSinov = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hFaolSinov.obunaliRuxsat, true)
    const kNode = hFaolSinov.tekisKurslar.find((k) => k.id === 'kurs_a')
    assert.equal(kNode.ochiq, true)
    assert.equal(kNode.sinovmi, true)
    assert.equal(kNode.sinovDarsChegarasi, 4)
    assert.ok(kNode.obunaTugashAt)

    const vid1 = await videoRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/video?videoId=vid_d1'))
    const vid5 = await videoRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/video?videoId=vid_d5'))
    assert.equal(vid1.status, 200)
    assert.equal(vid5.status, 403, 'Chegaradan keyingi 5-dars yopiq bo‘lishi shart!')

    // [B2-3] Shu Telegram (chatId: 777888) boshqa hisobga ulansa -> ikkinchi sinov berilmaydi (tg_ishlatilgan)
    db._state.users.get('u_talaba2').telegramUlanish = { chatId: '777888', username: 'yangi_tg', xabarlar: true }
    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const hTgBand = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hTgBand.sinovHuquqi.mumkin, false)
    assert.equal(hTgBand.sinovHuquqi.sabab, 'tg_ishlatilgan')

    // [B2-5] Muddati tugagan sinov -> sinov darslari yopiladi va bir martalik huquq qayta tiklanmaydi!
    mockState.session = { user: { id: 'u_yangi', role: 'student' } }
    db._state.azoliklar.get('kurs_a:u_yangi').tugashAt = new Date(Date.now() - 60_000)
    const hTugagan = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hTugagan.obunaliRuxsat, false)
    assert.equal(hTugagan.tekisKurslar.find((k) => k.id === 'kurs_a').ochiq, false)
    assert.equal(hTugagan.sinovHuquqi.mumkin, false)
    assert.equal(hTugagan.sinovHuquqi.sabab, 'ishlatilgan')

    // [B2-6] Faol pullik a'zolik -> tegishli kurs ochiq, sinov yoqilmaydi va amaldagi muddat saqlanadi!
    const pullikTugash = new Date(Date.now() + 28 * 86400_000)
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_b', userId: 'u_talaba1' } },
      create: { kursId: 'kurs_b', userId: 'u_talaba1', holat: 'faol', manba: 'karta_chek', tugashAt: pullikTugash, sinovDarsChegarasi: null },
      update: {},
    })
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const hPullik = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hPullik.obunaliRuxsat, true)
    assert.equal(hPullik.tekisKurslar.find((k) => k.id === 'kurs_b').ochiq, true)
    assert.equal(hPullik.sinovHuquqi.mumkin, false)
    assert.equal(hPullik.sinovHuquqi.sabab, 'pullik_bor')
    const pullikSinov = await sinovRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/sinov', { method: 'POST' }))
    assert.equal(pullikSinov.status, 409)
    assert.equal(new Date(db._state.azoliklar.get('kurs_b:u_talaba1').tugashAt).getTime(), pullikTugash.getTime())
  })

  test('B4: Audio 00:00 -> 00:21 -> 00:24 sinxronligi, kechikkan so‘rov himoyasi, ataylab orqaga qaytarish va Video pauza devor vaqti', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_audio7', userId: 'u_talaba1' } },
      create: { kursId: 'kurs_audio7', userId: 'u_talaba1', holat: 'faol', manba: 'admin', tugashAt: null },
      update: {},
    })
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_a', userId: 'u_talaba1' } },
      create: { kursId: 'kurs_a', userId: 'u_talaba1', holat: 'faol', manba: 'admin', tugashAt: null },
      update: {},
    })
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    const t0 = Date.now() - 10_000
    // 1. 00:00 -> 00:21 pauza
    const p21 = await (
      await audioRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/audio', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { audioId: 'aud_7_bob1', oxirgiSoniya: 21, jamiSoniya: 600, hodisaVaqtiMs: t0 + 1000 },
        }),
      )
    ).json()
    assert.equal(p21.tinglash.oxirgiSoniya, 21)

    const g21 = await (
      await audioRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/audio?audioId=aud_7_bob1'))
    ).json()
    const h21 = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(g21.audio.tinglash.oxirgiSoniya, 21)
    assert.equal(h21.audiolar[0].tinglash.oxirgiSoniya, 21)

    // 2. 00:21 -> 00:24 pauza
    const p24 = await (
      await audioRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/audio', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { audioId: 'aud_7_bob1', oxirgiSoniya: 24, jamiSoniya: 600, hodisaVaqtiMs: t0 + 4000 },
        }),
      )
    ).json()
    assert.equal(p24.tinglash.oxirgiSoniya, 24)

    // 3. Kechikib kelgan eski heartbeat (t0 + 2000 < t0 + 4000, oxirgiSoniya: 22) -> 24 ni buzib yubormasligi shart!
    const kechikkan = await (
      await audioRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/audio', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { audioId: 'aud_7_bob1', oxirgiSoniya: 22, jamiSoniya: 600, hodisaVaqtiMs: t0 + 2000 },
        }),
      )
    ).json()
    assert.equal(kechikkan.eskirganSorov, true)
    assert.equal(kechikkan.tinglash.oxirgiSoniya, 24)

    const g24 = await (
      await audioRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/audio?audioId=aud_7_bob1'))
    ).json()
    const h24 = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(g24.audio.tinglash.oxirgiSoniya, 24)
    assert.equal(h24.audiolar[0].tinglash.oxirgiSoniya, 24)

    // 4. O'quvchi ATAYLAB 00:08 ga orqaga qaytardi (yangi hodisaVaqtiMs: t0 + 6000) -> 8 saqlanadi!
    const ataylabOrqaga = await (
      await audioRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/audio', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { audioId: 'aud_7_bob1', oxirgiSoniya: 8, jamiSoniya: 600, hodisaVaqtiMs: t0 + 6000 },
        }),
      )
    ).json()
    assert.equal(ataylabOrqaga.tinglash.oxirgiSoniya, 8)

    // 5. Video: 2.5s ichida pauza bosilganda oxirgiHeartbeatAt nolga tushib ketmaydi, keyingi davom ettirishda progress yo'qolmaydi
    await videoRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/video?videoId=vid_d1'))
    const korishRow = db._state.videoKorishlar.get('vid_d1:u_talaba1')
    const beshSoniyaOldin = new Date(Date.now() - 5000)
    korishRow.oxirgiHeartbeatAt = beshSoniyaOldin

    const v1 = await (
      await videoRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/video', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { videoId: 'vid_d1', joriySoniya: 5, jamiSoniya: 600, tugadi: false },
        }),
      )
    ).json()
    assert.equal(v1.korish.maxSoniya, 5)
    assert.equal(v1.korish.yigilganSoniya, 5)

    // 2 soniyadan keyin pauza + beacon kelsa, oxirgiHeartbeatAt yangilanib yuborilmaydi
    const ikkiSoniyaOldin = new Date(Date.now() - 2000)
    db._state.videoKorishlar.get('vid_d1:u_talaba1').oxirgiHeartbeatAt = ikkiSoniyaOldin
    await videoRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/video', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { videoId: 'vid_d1', joriySoniya: 7, jamiSoniya: 600, tugadi: false },
      }),
    )
    assert.equal(
      new Date(db._state.videoKorishlar.get('vid_d1:u_talaba1').oxirgiHeartbeatAt).getTime(),
      ikkiSoniyaOldin.getTime(),
    )
  })

  test('B5: topshiriq_qayta_tekshir (8 g -> 16 g) ombor vaqtinchalik 502 qaytarib 2-urinishda ishlaganda ham 400 emas 200 va 5 -> 4 yashil qaytaradi', async () => {
    const savollar = [
      { id: 's1', toplamId: 'mt_b5', raqam: 1, usulRaqami: 1, shartMatn: 'M1', togriKalit: '8 g', asosiySon: 8, birlik: 'g', muqobilKalitlar: [] },
      { id: 's2', toplamId: 'mt_b5', raqam: 2, usulRaqami: 1, shartMatn: 'M2', togriKalit: '11.2 L', asosiySon: 11.2, birlik: 'L', muqobilKalitlar: [] },
      { id: 's3', toplamId: 'mt_b5', raqam: 3, usulRaqami: 1, shartMatn: 'M3', togriKalit: 'Fe3O4', asosiySon: null, birlik: null, muqobilKalitlar: [] },
      { id: 's4', toplamId: 'mt_b5', raqam: 4, usulRaqami: 1, shartMatn: 'M4', togriKalit: '44 g', asosiySon: 44, birlik: 'g', muqobilKalitlar: [] },
      { id: 's5', toplamId: 'mt_b5', raqam: 5, usulRaqami: 1, shartMatn: 'M5', togriKalit: '2 mol', asosiySon: 2, birlik: 'mol', muqobilKalitlar: [] },
    ]
    const toplam = {
      id: 'mt_b5',
      kursId: 'kurs_a',
      darsRaqam: 1,
      nomi: 'B5 to‘plam',
      masalaSoni: 5,
      yashilMin: 4,
      binafshaMax: 1,
      kulrangMax: 0,
      sariqMax: 0,
      qizilMax: 0,
      holat: 'faol',
      majburiy: true,
    }
    let topRow = null
    let natRows = []

    const db = yaratToLiqIlovaMock()
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_a', userId: 'u_talaba1' } },
      create: { kursId: 'kurs_a', userId: 'u_talaba1', holat: 'faol', manba: 'admin', tugashAt: null },
      update: {},
    })
    db.kursMasalaToplam = {
      findUnique: async () => ({ ...klon(toplam), masalalar: klon(savollar) }),
    }
    db.kursMasalaTopshiriq = {
      findUnique: async () =>
        topRow
          ? {
              ...klon(topRow),
              natijalar: klon(natRows),
              toplam: { ...klon(toplam), masalalar: klon(savollar) },
            }
          : null,
      create: async ({ data }) => {
        topRow = { id: 'top_b5_1', yashilSoni: 0, binafshaSoni: 0, kulrangSoni: 0, sariqSoni: 0, qizilSoni: 5, otdi: false, avvalOtdi: false, ...klon(data) }
        return klon(topRow)
      },
      upsert: async ({ create, update }) => {
        if (!topRow) topRow = { id: 'top_b5_1', ...klon(create) }
        else Object.assign(topRow, klon(update))
        return klon(topRow)
      },
      updateMany: async ({ data }) => {
        if (!topRow) return { count: 0 }
        Object.assign(topRow, klon(data))
        return { count: 1 }
      },
    }
    db.kursMasalaNatija = {
      findMany: async () => klon(natRows.filter((n) => n.yechimKorildi)),
      deleteMany: async () => {
        natRows = []
        return { count: 0 }
      },
      createMany: async ({ data }) => {
        natRows = klon(data)
        return { count: data.length }
      },
    }
    mockState.prisma = db

    let blobUrinish = 0
    globalThis.fetch = async (url) => {
      const u = String(url)
      if (u.startsWith('https://public.blob.vercel-storage.com/')) {
        blobUrinish += 1
        if (blobUrinish === 1) {
          // Vaqtinchalik 502 — omborRasminiYuklabOl 2-urinishda tiklashi shart!
          return new Response('Bad Gateway', { status: 502 })
        }
        const b = Buffer.from(await pngFaylYasa(2048, 55).arrayBuffer())
        return new Response(b, { status: 200, headers: { 'Content-Type': 'image/png' } })
      }
      return new Response(
        JSON.stringify({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                rasmSifati: 'yaroqli',
                masalalar: [
                  { yozilganRaqam: 1, mosRaqam: 1, hisobKalit: '8 g', yakuniyKalit: '8 g', yechimBor: true, yechimQadamlari: 'm = 0.2 * 40 = 8 g', mantiqTogri: true },
                  { yozilganRaqam: 2, mosRaqam: 2, hisobKalit: '11.2 L', yakuniyKalit: '11.2 L', yechimBor: true, yechimQadamlari: 'V = 0.5 * 22.4 = 11.2 L', mantiqTogri: true },
                  { yozilganRaqam: 3, mosRaqam: 3, hisobKalit: 'Fe3O4', yakuniyKalit: 'Fe3O4', yechimBor: true, yechimQadamlari: 'Fe:O = 3:4 -> Fe3O4', mantiqTogri: true },
                  { yozilganRaqam: 4, mosRaqam: 4, hisobKalit: '44 g', yakuniyKalit: '44 g', yechimBor: true, yechimQadamlari: 'm = 1 * 44 = 44 g', mantiqTogri: true },
                  { yozilganRaqam: 5, mosRaqam: 5, hisobKalit: '2 mol', yakuniyKalit: '2 mol', yechimBor: true, yechimQadamlari: 'n = 8 / 4 = 2 mol', mantiqTogri: true },
                ],
              }),
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const fd = new FormData()
    fd.append('toplamId', 'mt_b5')
    fd.append('files', pngFaylYasa(3000, 55))
    const yuklaRes = await masalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'multipart/form-data; boundary=b5Bound' },
        formData: fd,
      }),
    )
    assert.equal(yuklaRes.status, 200)
    assert.equal((await yuklaRes.json()).jami.yashilSoni, 5)

    // Admin 1-masala kalitini 8 g -> 16 g ga o'zgartiradi va qayta tekshirtiradi
    savollar[0].togriKalit = '16 g'
    savollar[0].asosiySon = 16
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }

    const qaytaRes = await adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://www.jdakimyo.uz',
          host: 'www.jdakimyo.uz',
        },
        body: { amal: 'topshiriq_qayta_tekshir', topshiriqId: 'top_b5_1' },
      }),
    )
    assert.equal(qaytaRes.status, 200, 'Vaqtinchalik 502 tiklanib 200 qaytishi shart!')
    const qaytaJson = await qaytaRes.json()
    assert.equal(qaytaJson.jami.yashilSoni, 4, 'Yashil javoblar 5 tadan 4 taga tushishi shart!')
    assert.notEqual(qaytaJson.natijalar.find((n) => n.raqam === 1).rang, MASALA_RANG.YASHIL)
    assert.equal(blobUrinish, 2)

    // DNS rebinding / ichki IP himoyasi: ombor domeni ichki IP (127.0.0.1) qaytarsa SSRF fail-closed bloklanadi
    mockState.dnsRecords = {
      'public.blob.vercel-storage.com': [{ address: '127.0.0.1', family: 4 }],
    }
    const ssrfRes = await adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://www.jdakimyo.uz',
          host: 'www.jdakimyo.uz',
        },
        body: { amal: 'topshiriq_qayta_tekshir', topshiriqId: 'top_b5_1' },
      }),
    )
    assert.equal(ssrfRes.status, 400)
  })

  test('B6: Obunasiz, faol sinovdagi, muddati o‘tgan sinov va faol pullik hisoblarda bildirishnoma huquqi (holat vs push API)', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db

    // 1. Obunasiz hisob -> kirishRuxsati: true, obunaliRuxsat: false, bildirishnomaRuxsati: false, push POST -> 403
    mockState.session = { user: { id: 'u_yangi', role: 'student' } }
    const hObunasiz = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hObunasiz.kirishRuxsati, true)
    assert.equal(hObunasiz.obunaliRuxsat, false)
    assert.equal(hObunasiz.bildirishnomaRuxsati, false)

    const pushGetObunasiz = await (await pushRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push'))).json()
    assert.equal(pushGetObunasiz.obunachimi, false)

    const pushPostObunasiz = await pushRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'sozlama', ilovaKreativEslatma: false },
      }),
    )
    assert.equal(pushPostObunasiz.status, 403)

    // 2. Faol sinovdagi hisob -> obunaliRuxsat: true, bildirishnomaRuxsati: true, push POST -> 200
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_a', userId: 'u_yangi' } },
      create: {
        kursId: 'kurs_a',
        userId: 'u_yangi',
        holat: 'faol',
        manba: 'trial',
        tugashAt: new Date(Date.now() + 3 * 86400_000),
        sinovDarsChegarasi: 4,
      },
      update: {},
    })
    const hSinov = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hSinov.obunaliRuxsat, true)
    assert.equal(hSinov.bildirishnomaRuxsati, true)

    const pushGetSinov = await (await pushRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push'))).json()
    assert.equal(pushGetSinov.obunachimi, true)

    const pushPostSinov = await pushRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'sozlama', ilovaKreativEslatma: false, ilovaTestEslatma: true },
      }),
    )
    assert.equal(pushPostSinov.status, 200)

    // 3. Muddati o'tgan sinov -> obunaliRuxsat: false, bildirishnomaRuxsati: false, push POST -> 403
    db._state.azoliklar.get('kurs_a:u_yangi').tugashAt = new Date(Date.now() - 60_000)
    const hTugagan = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hTugagan.obunaliRuxsat, false)
    assert.equal(hTugagan.bildirishnomaRuxsati, false)

    const pushPostTugagan = await pushRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'sozlama', ilovaKreativEslatma: true },
      }),
    )
    assert.equal(pushPostTugagan.status, 403)

    // 4. Faol pullik a'zolik -> obunaliRuxsat: true, bildirishnomaRuxsati: true, push POST -> 200
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_b', userId: 'u_talaba1' } },
      create: {
        kursId: 'kurs_b',
        userId: 'u_talaba1',
        holat: 'faol',
        manba: 'karta_chek',
        tugashAt: new Date(Date.now() + 30 * 86400_000),
      },
      update: {},
    })
    const hPullik = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hPullik.obunaliRuxsat, true)
    assert.equal(hPullik.bildirishnomaRuxsati, true)

    const pushPostPullik = await pushRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'sozlama', ilovaKreativEslatma: true },
      }),
    )
    assert.equal(pushPostPullik.status, 200)
  })

  test('B7: Mashq (saqlangan va xatolar rasmUrl), savol shikoyati (urinishga bog‘lash + takroriy yuborish) va Test yakunlash vs tahlil ball/XP mosligi', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_b', userId: 'u_talaba1' } },
      create: { kursId: 'kurs_b', userId: 'u_talaba1', holat: 'faol', manba: 'admin', tugashAt: null },
      update: {},
    })

    // Test nomida "7-dars" so'zi YO'Q, faqat aniq darsRaqam=7 ustuni bor (testDarsRaqaminiAjrat tuzatishi sinovi!)
    db._state.savolBanklar.set('sb_7_1', {
      id: 'sb_7_1',
      kursId: 'kurs_b',
      darsRaqam: 7,
      faol: true,
      matn: 'Benzol halqasida nechta pi-elektron bor?',
      rasmUrl: 'https://public.blob.vercel-storage.com/benzol.png',
      variantlar: [
        { id: 'a', matn: '6 ta', rasmUrl: 'https://public.blob.vercel-storage.com/var-6.png' },
        { id: 'b', matn: '4 ta', rasmUrl: null },
      ],
      togriId: 'a',
      izoh: 'Aromatik sekstet — 6 ta pi-elektron.',
      createdAt: new Date(Date.now() - 10_000),
    })
    db._state.savolBanklar.set('sb_7_2', {
      id: 'sb_7_2',
      kursId: 'kurs_b',
      darsRaqam: 7,
      faol: true,
      matn: 'Etilen molekulasida uglerod gibridlanishi qanday?',
      rasmUrl: 'https://public.blob.vercel-storage.com/etilen.png',
      variantlar: [
        { id: 'a', matn: 'sp2', rasmUrl: 'https://public.blob.vercel-storage.com/var-sp2.png' },
        { id: 'b', matn: 'sp3' },
      ],
      togriId: 'a',
      izoh: 'Qo‘shbog‘dagi uglerod sp2 gibridlangan.',
      createdAt: new Date(Date.now() - 5_000),
    })
    db._state.mavzuTestlar.set('test_org_7', {
      id: 'test_org_7',
      kursId: 'kurs_b',
      slug: 'aromatik-nazorat',
      nomi: 'Aromatik uglevodorodlar nazorati',
      mavzuNomi: 'Arenlar va alkenlar',
      darsRaqam: 7,
      tartib: 1,
      holat: 'faol',
      vaqtDaqiqa: 20,
      urinishXp: 20,
      aralashtir: false,
      izohKorsat: true,
      savolBankDanSoni: 2,
      savollar: [],
    })

    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    // 1. 1-urinishni boshlab, 1 ta to'g'ri va 1 ta xato javob bilan yakunlaymiz (50%, +20 XP birinchi urinish)
    const bosh1 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'boshlash', testId: 'test_org_7' },
        }),
      )
    ).json()
    assert.equal(bosh1.savollar.length, 2)
    const ur1Id = bosh1.urinish.id
    for (const q of db._state.savolBanklar.values()) q.faol = false
    const davom = await testRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: { amal: 'boshlash', testId: 'test_org_7' },
    }))
    const saqlangan = await davom.json()
    assert.equal(saqlangan.urinish.id, ur1Id)
    assert.equal(saqlangan.savollar.length, 2)
    for (const q of db._state.savolBanklar.values()) q.faol = true

    const yak1 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: {
            amal: 'yakunlash',
            urinishId: ur1Id,
            javoblar: { sb_7_1: 'a', sb_7_2: 'b' },
          },
        }),
      )
    ).json()
    assert.equal(yak1.baho.ball, 1)
    assert.equal(yak1.baho.jamiSavollar, 2)
    assert.equal(yak1.baho.foiz, 50)
    assert.equal(yak1.berilganXp, 20)
    assert.equal(yak1.xpTuri, 'birinchi')

    // 2. sb_7_1 savolini yulduzcha bilan saqlaymiz va mashq (saqlangan + xatolar) javoblarida rasmUrl saqlanishini tekshiramiz
    const belgilaRes = await mashqRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/mashq', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'belgila', testId: 'test_org_7', savolId: 'sb_7_1' },
      }),
    )
    assert.equal(belgilaRes.status, 200)

    const saqlanganMashq = await (
      await mashqRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/mashq?turi=saqlangan'))
    ).json()
    assert.equal(saqlanganMashq.savollar.length, 1)
    assert.equal(saqlanganMashq.savollar[0].id, 'sb_7_1')
    assert.equal(saqlanganMashq.savollar[0].rasmUrl, 'https://public.blob.vercel-storage.com/benzol.png')
    assert.equal(saqlanganMashq.savollar[0].variantlar[0].rasmUrl, 'https://public.blob.vercel-storage.com/var-6.png')

    const xatolarMashq = await (
      await mashqRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/mashq?turi=xatolar'))
    ).json()
    assert.equal(xatolarMashq.savollar.length, 1)
    assert.equal(xatolarMashq.savollar[0].id, 'sb_7_2')
    assert.equal(xatolarMashq.savollar[0].rasmUrl, 'https://public.blob.vercel-storage.com/etilen.png')
    assert.equal(xatolarMashq.savollar[0].variantlar[0].rasmUrl, 'https://public.blob.vercel-storage.com/var-sp2.png')

    // 3. Savol shikoyati: savol + urinish bog'lanadi, savolMatn bankdan topiladi; qayta yuborilganda allaqachon: true qaytadi
    const shk1 = await (
      await shikoyatRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/savol-shikoyati', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: {
            testId: 'test_org_7',
            urinishId: ur1Id,
            savolId: 'sb_7_2',
            sabab: 'rasm',
            izoh: 'Variant rasmida chizma biroz siljigan ko‘rinyapti.',
          },
        }),
      )
    ).json()
    assert.equal(shk1.success, true)
    assert.equal(shk1.allaqachon, false)
    const saqlanganShikoyat = db._state.savolShikoyatlar.get(shk1.shikoyat.id)
    assert.equal(saqlanganShikoyat.urinishId, ur1Id)
    assert.equal(saqlanganShikoyat.savolId, 'sb_7_2')
    assert.ok(saqlanganShikoyat.savolMatn.includes('Etilen molekulasida'))

    const shkTakror = await (
      await shikoyatRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/savol-shikoyati', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: {
            testId: 'test_org_7',
            urinishId: ur1Id,
            savolId: 'sb_7_2',
            sabab: 'matn',
            izoh: 'Ikkinchi marta bosildi',
          },
        }),
      )
    ).json()
    assert.equal(shkTakror.success, true)
    assert.equal(shkTakror.allaqachon, true)
    assert.equal(shkTakror.shikoyat.id, shk1.shikoyat.id)
    assert.equal(db._state.savolShikoyatlar.size, 1)

    // 4. Shikoyatdan keyin admin sb_7_2 ni nofaol (faol: false) qilsa ham, 1-urinish tahlilini qayta ochganda ball/foiz/XP buzilmaydi!
    db._state.savolBanklar.get('sb_7_2').faol = false
    const tahlil1 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'tahlil', urinishId: ur1Id },
        }),
      )
    ).json()
    assert.equal(tahlil1.baho.ball, yak1.baho.ball)
    assert.equal(tahlil1.baho.jamiSavollar, yak1.baho.jamiSavollar)
    assert.equal(tahlil1.baho.foiz, yak1.baho.foiz)
    assert.equal(tahlil1.berilganXp, 20)
    assert.equal(tahlil1.xpTuri, 'birinchi')

    // 5. 2-urinishda 100% (>=80%) yechganda +10 XP o'zlashtirish bonusi beriladi va tahlilda ham bir xil qaytadi
    db._state.savolBanklar.get('sb_7_2').faol = true
    const bosh2 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'boshlash', testId: 'test_org_7' },
        }),
      )
    ).json()
    const yak2 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: {
            amal: 'yakunlash',
            urinishId: bosh2.urinish.id,
            javoblar: { sb_7_1: 'a', sb_7_2: 'a' },
          },
        }),
      )
    ).json()
    assert.equal(yak2.baho.foiz, 100)
    assert.equal(yak2.berilganXp, 10)
    assert.equal(yak2.xpTuri, 'ozlashtirish')

    const tahlil2 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'tahlil', urinishId: bosh2.urinish.id },
        }),
      )
    ).json()
    assert.equal(tahlil2.baho.foiz, 100)
    assert.equal(tahlil2.berilganXp, 10)
    assert.equal(tahlil2.xpTuri, 'ozlashtirish')
  })

  test('B8: Duelga qayta kirishda qolgan vaqt va yakuniy natija/XP, eskirgan QR javoblari hamda o‘qilgan e’lon holatining saqlanishi', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db

    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_b', userId: 'u_talaba1' } },
      create: { kursId: 'kurs_b', userId: 'u_talaba1', holat: 'faol', manba: 'admin', tugashAt: null },
      update: {},
    })
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_b', userId: 'u_talaba2' } },
      create: { kursId: 'kurs_b', userId: 'u_talaba2', holat: 'faol', manba: 'admin', tugashAt: null },
      update: {},
    })

    // --- 1. DUEL: qayta kirishda qolganSoniya va vaqt tugagach birinchi qayta kirishdayoq yakuniy natija + XP + tahlil.rasmUrl ---
    const duelSavollar = Array.from({ length: 5 }, (_, i) => ({
      id: `ds_${i + 1}`,
      testId: 'test_duel_1',
      sourceTestId: 'test_duel_1',
      mavzuNomi: 'Organika',
      matn: `${i + 1}-duel savoli`,
      rasmUrl: i === 0 ? 'https://public.blob.vercel-storage.com/duel-q1.png' : null,
      variantlar: [
        { id: 'a', matn: 'To‘g‘ri javob' },
        { id: 'b', matn: 'Noto‘g‘ri javob' },
      ],
      togriId: 'a',
      izoh: `${i + 1}-izoh`,
    }))
    await db.kursDuel.create({
      data: {
        id: 'duel_b8_1',
        kod: 'KIMYO8',
        kursId: 'kurs_b',
        turi: 'dost',
        holat: 'jarayonda',
        birinchiUserId: 'u_talaba1',
        ikkinchiUserId: 'u_talaba2',
        savollar: duelSavollar,
        savolSoni: 5,
        harSavolSoniya: 45,
        joriyIndeks: 0,
        boshlanganAt: new Date(Date.now() - 15_000),
        savolBoshlandiAt: new Date(Date.now() - 15_000),
      },
    })

    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    // u_talaba1 1-savolga to'g'ri javob beradi
    const javobRes = await (
      await duelRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/duel', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'javob', duelId: 'duel_b8_1', indeks: 0, varId: 'a' },
        }),
      )
    ).json()
    assert.equal(javobRes.duel.birinchiBall, 1)
    assert.equal(javobRes.duel.meningJoriyJavobim, 'a')

    // 15 soniya o'tgach qayta kirganda qolganSoniya ~30s va tanlangan javob saqlangan bo'lishi shart
    const qaytaKirish = await (
      await duelRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/duel?id=duel_b8_1'))
    ).json()
    assert.equal(qaytaKirish.duel.holat, 'jarayonda')
    assert.ok(qaytaKirish.duel.qolganSoniya >= 25 && qaytaKirish.duel.qolganSoniya <= 32)
    assert.equal(qaytaKirish.duel.meningJoriyJavobim, 'a')

    // Ikkala o'quvchi ham 15 daqiqaga chiqib ketib qayta Lobbyga kirganda -> birinchi GET dayoq duel yakunlanadi va tarixda +25 XP chiqadi!
    const duelRow = db._state.duellar.get('duel_b8_1')
    duelRow.boshlanganAt = new Date(Date.now() - 15 * 60_000)
    duelRow.savolBoshlandiAt = new Date(Date.now() - 15 * 60_000)

    const lobbyQayta = await (
      await duelRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/duel'))
    ).json()
    assert.equal(lobbyQayta.aktivDuel, null)
    assert.equal(lobbyQayta.statistika.jamiGalaba, 1)
    assert.equal(lobbyQayta.statistika.bugungiXpSoni, 1)
    assert.equal(lobbyQayta.tarix[0].id, 'duel_b8_1')
    assert.equal(lobbyQayta.tarix[0].golibUserId, 'u_talaba1')
    assert.equal(lobbyQayta.tarix[0].berilganXp, DUEL_GOLIB_XP)

    const yakuniyDuel = await (
      await duelRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/duel?id=duel_b8_1'))
    ).json()
    assert.equal(yakuniyDuel.duel.holat, 'yakunlandi')
    assert.equal(yakuniyDuel.duel.golibUserId, 'u_talaba1')
    assert.equal(yakuniyDuel.duel.berilganXp, DUEL_GOLIB_XP)
    assert.equal(yakuniyDuel.duel.tahlil[0].rasmUrl, 'https://public.blob.vercel-storage.com/duel-q1.png')

    // --- 2. QR KOD: muddati o'tgan QR uchun GET va POST amallarining javobi ---
    const qrYarat = await (
      await authRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.10' },
          body: { amal: 'qr_boshla' },
        }),
      )
    ).json()
    assert.equal(qrYarat.success, true)

    // Muddatni o'tkazib yuboramiz
    const qrYozuv = [...db._state.kirishKodlar.values()].find((k) => k.token === qrYarat.token)
    qrYozuv.tugashVaqti = new Date(Date.now() - 5_000)

    const qrPollEskirgan = await (
      await authRoute.GET(
        sorovYasa(`https://www.jdakimyo.uz/api/ilova/kurs/auth?token=${qrYarat.token}`, {
          headers: { 'x-forwarded-for': '198.51.100.10' },
        }),
      )
    ).json()
    assert.equal(qrPollEskirgan.holat, 'muddati_tugagan')

    const qrTasdiqEskirgan = await authRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.10' },
        body: { amal: 'qr_tasdiqla', token: qrYarat.token },
      }),
    )
    assert.equal(qrTasdiqEskirgan.status, 400)

    const qrKodEskirgan = await authRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.10' },
        body: { amal: 'qr_kod_tasdiqla', kod: qrYarat.kod },
      }),
    )
    assert.equal(qrKodEskirgan.status, 400)

    // Telefonda tasdiqlangan, ammo kompyuter almashishga ulgurmay 5 daqiqasi o'tib ketgan QR ham muddati_tugagan va 401 qaytaradi
    qrYozuv.holat = 'tasdiqlangan'
    qrYozuv.userId = 'u_talaba1'
    const qrTasdiqlanganLekinEskirgan = await (
      await authRoute.GET(sorovYasa(`https://www.jdakimyo.uz/api/ilova/kurs/auth?token=${qrYarat.token}`))
    ).json()
    assert.equal(qrTasdiqlanganLekinEskirgan.holat, 'muddati_tugagan')

    const mobilTokenEskirgan = await authRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.10' },
        body: { amal: 'mobil_token_ol', token: qrYarat.token },
      }),
    )
    assert.equal(mobilTokenEskirgan.status, 401)

    // --- 3. E'LONLAR: "Tanishdim" holati qayta kirganda ham saqlanib qoladi ---
    db._state.elonlar.set('el_1', {
      id: 'el_1',
      kursId: null,
      sarlavha: 'Qishki olimpiada',
      matn: 'Yakshanba kuni sinov bo‘ladi.',
      turi: 'yangilik',
      faol: true,
      pin: true,
      createdAt: new Date(),
    })
    db._state.elonlar.set('el_2', {
      id: 'el_2',
      kursId: 'kurs_b',
      sarlavha: 'Organika yangi dars',
      matn: '7-dars yuklandi.',
      turi: 'muhim',
      faol: true,
      pin: false,
      createdAt: new Date(),
    })

    const holatOldin = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(holatOldin.oqilmaganElonlarSoni, 2)
    assert.equal(holatOldin.elonlar.find((e) => e.id === 'el_2').tanishdim, false)

    const elonTasdiq = await elonTasdiqRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/elon/tasdiq', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { elonId: 'el_2' },
      }),
    )
    assert.equal(elonTasdiq.status, 200)

    // Qayta kirganda (GET /holat) o'qilgan holat va sanoq saqlanadi
    const holatKeyin = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(holatKeyin.oqilmaganElonlarSoni, 1)
    const el2Keyin = holatKeyin.elonlar.find((e) => e.id === 'el_2')
    assert.equal(el2Keyin.tanishdim, true)
    assert.equal(el2Keyin.tanishganlarSoni, 1)
  })

  test('Admin a’zoligi — kurs, Telegram, muddati yaqin filtr va sahifa chegarasi', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const url = 'https://www.jdakimyo.uz/api/admin/ilova-kurs?'
    let odam, royxat
    db.user.findMany = async opts => {
      odam = opts
      return Array.from({ length: 21 }, (_, i) => ({ id: String(i) }))
    }
    db.kursAzolik.count = async () => 24
    db.kursAzolik.findMany = async opts => { royxat = opts; return [] }
    const tanla = await adminKursRoute.GET(sorovYasa(url + 'royxat=tanlash&q=%40ali&kurs=kurs_b'))
    assert.equal(tanla.status, 200)
    const top = await tanla.json()
    assert.equal(top.odamlar.length, 20)
    assert.equal(top.kop, true)
    assert.equal(odam.where.isBanned, false)
    assert.equal(odam.select.kursAzoliklar.where.kursId, 'kurs_b')
    assert.equal(odam.where.OR.find(x => x.telegramUlanish).telegramUlanish.username.contains, 'ali')
    assert.equal((await adminKursRoute.GET(sorovYasa(url + 'royxat=talaba&q=a'))).status, 400)
    const talaba = await adminKursRoute.GET(sorovYasa(url + 'royxat=talaba&q=ali'))
    assert.equal(talaba.status, 200)
    assert.equal((await talaba.json()).odamlar.length, 20)
    assert.equal(odam.where.isBanned, false)
    assert.equal(odam.select.kursAzoliklar.where, undefined)
    assert.equal(odam.select.kursAzoliklar.select.kursId, true)
    assert.equal(odam.select.kursAzoliklar.select.updatedAt, true)
    const filtr = await adminKursRoute.GET(sorovYasa(url + 'royxat=azolar&kurs=kurs_b&holat=yaqin&page=100'))
    assert.equal(filtr.status, 200)
    assert.equal((await filtr.json()).sahifa, 2)
    assert.equal(royxat.skip, 20)
    assert.equal(royxat.where.AND[0].kursId, 'kurs_b')
    const sana = royxat.where.AND[1].tugashAt
    assert.equal(sana.lte - sana.gt, 7 * 86400000)
    assert.equal(royxat.where.AND[1].holat, 'faol')
  })

  test('Admin a’zoligi — ota kurs, parallel yozish, bloklangan hisob va eskirgan tasdiq', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const url = 'https://www.jdakimyo.uz/api/admin/ilova-kurs'
    const userId = 'u_talaba2'
    const yoz = param => adminKursRoute.POST(sorovYasa(url, {
      method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
      body: { turi: 'azo_qosh', kursId: 'kurs_a', userId, kutilgan: null, xabarYuborma: true, obunaKun: 60, ...param },
    }))
    db.kursAzolik.create = async ({ data }) => {
      const { kursId, userId } = data
      if (db._state.azoliklar.has(kursId + ':' + userId)) throw Object.assign(new Error('Takror'), { code: 'P2002' })
      return db.kursAzolik.upsert({ where: { kursId_userId: { kursId, userId } }, create: data, update: {} })
    }
    db._state.users.get(userId).isBanned = true
    assert.equal((await yoz({})).status, 400)
    db._state.users.get(userId).isBanned = false
    assert.equal((await yoz({ kursId: 'kat_kimyo0', obunaKun: 0 })).status, 200)
    assert.equal((await yoz({})).status, 409)
    assert.equal(db._state.azoliklar.has('kurs_a:' + userId), false)
    const ota = db._state.azoliklar.get('kat_kimyo0:' + userId)
    ota.manba = 'trial'
    const natija = await Promise.all([yoz({}), yoz({})])
    assert.deepEqual(natija.map(r => r.status).sort(), [200, 409])
    assert.equal((await yoz({ kursId: 'kurs_b', obunaKun: 30 })).status, 200)
    const a = db._state.azoliklar.get('kurs_a:' + userId)
    const b = db._state.azoliklar.get('kurs_b:' + userId)
    assert.equal(Math.round((a.tugashAt - b.tugashAt) / 86400000), 30)
    b.holat = 'nofaol'
    const davom = () => yoz({ turi: 'azo_holat', id: b.id, holat: 'faol', kutilgan: b.updatedAt.toISOString() })
    const eski = +b.tugashAt
    assert.equal((await davom()).status, 200)
    assert.equal(+b.tugashAt, eski)
    b.holat = 'nofaol'
    b.tugashAt = new Date(Date.now() - 1000)
    assert.equal((await davom()).status, 409)
    assert.equal(b.holat, 'nofaol')
  })

  test('Admin a’zoligi — faol obunani qisqartirmaslik, takroriy yozuvni rad etish va muddatni uzaytirish', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const url = 'https://www.jdakimyo.uz/api/admin/ilova-kurs'
    const userId = 'u_talaba2'
    const kursId = 'kurs_b'
    const amal = (param) => adminKursRoute.POST(sorovYasa(url, {
      method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
      body: { turi: 'azo_qosh', kursId, userId, xabarYuborma: true, obunaKun: 30, ...param },
    }))
    const tugashAt = new Date(Date.now() + 15 * 86400000)
    const avval = await db.kursAzolik.upsert({ where: { kursId_userId: { kursId, userId } },
      create: { kursId, userId, holat: 'faol', manba: 'admin', tugashAt }, update: { holat: 'faol', manba: 'admin', tugashAt } })
    const kutilgan = avval.updatedAt.toISOString()
    const takror = () => amal({ kutilgan, uzaytir: true })
    assert.equal((await amal({ kutilgan: null })).status, 409)
    assert.equal((await amal({ kutilgan })).status, 409)
    assert.equal((await amal({ kutilgan, uzaytir: true, obunaKun: -1 })).status, 400)
    const javoblar = await Promise.all([takror(), takror()])
    assert.deepEqual(javoblar.map(r => r.status).sort(), [200, 409])
    const res = javoblar.find(r => r.status === 200)
    assert.equal(Date.parse((await res.json()).azolik.tugashAt), tugashAt.getTime() + 30 * 86400000)
    assert.equal((await amal({ kutilgan, uzaytir: true })).status, 409)
    assert.equal((await adminKursRoute.GET(sorovYasa(url + '?royxat=tanlash&kurs=kurs_b&q=a'))).status, 400)
  })

  test('B10. Soxta Telegram jo‘natuvchisi kunlik va test roziligini mustaqil tekshiradi', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    mockState.telegramConfigured = true
    const { kursOquvchisigaTelefongaYubor } = await import('../lib/ilova-bildirishnoma.js')
    const userId = 'u_talaba1'
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_b', userId } },
      create: { kursId: 'kurs_b', userId, holat: 'faol', manba: 'admin', tugashAt: null },
      update: { holat: 'faol', tugashAt: null },
    })
    for (const kun of [true, false]) for (const sinov of [true, false]) {
      db._state.users.get(userId).notificationSettings = { ilovaKreativEslatma: kun, ilovaTestEslatma: sinov }
      for (const [sabab, ruxsat] of [['kechki_choy', kun], ['test_elon', sinov], ['top5_xavf', sinov]]) {
        const son = mockState.sentTelegram.length
        await kursOquvchisigaTelefongaYubor(userId, { sabab, sarlavha: 'Sinov', matn: 'Mahalliy tekshiruv' })
        assert.equal(mockState.sentTelegram.length - son, Number(ruxsat), sabab)
      }
    }
  })

  test('B2.1 + kengaytirilgan B6: Telegram kirish vs Profil->Ulash qaytish manzillari, 4 xil kanal kombinatsiyasi, alohida eslatma toggle va e’lon hisoblagichlari', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    mockState.telegramConfigured = true
    process.env.TELEGRAM_BOT_TOKEN = 'test-tg-token'
    process.env.TELEGRAM_WEBHOOK_SIR = 'test-tg-secret'
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'
    process.env.VAPID_PRIVATE_KEY = 'UUxI4O8-FbRouAevSmBQ6o18hgE4nSG3qwvJTfKc-ls'

    // --- B2.1 (1-oqim): Oddiy Telegram orqali kirish (/start ilova_<token>) -> Asosiy (/ilova), URL da sessiya yo'q ---
    const tgBoshla = await (
      await authRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.25' },
          body: { amal: 'tg_boshla' },
        }),
      )
    ).json()
    assert.equal(tgBoshla.success, true)

    await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          message: {
            chat: { id: 700101, type: 'private' },
            from: { id: 700101, username: 'talaba1_tg', first_name: 'Talaba' },
            text: `/start ilova_${tgBoshla.token}`,
          },
        },
      }),
    )
    // K-2: /start ilova_<token> avval inline tasdiq tugmalarini yuboradi (1-klik CSRF yopiq)
    const taklifXabar = mockState.sentTelegram.at(-1)
    assert.ok(taklifXabar.matn.includes('kirish so‘rovi'), 'Avval tasdiq so‘rovi yuborilishi shart!')
    assert.ok(
      JSON.stringify(taklifXabar.qoshimcha?.reply_markup || {}).includes(`sayt:ilova_kirish:ok:${tgBoshla.token}`),
      'Inline tasdiq tugmasi bo‘lishi shart!'
    )

    // Foydalanuvchi inline "✅ Kirishga ruxsat berish" tugmasini bosadi
    await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          callback_query: {
            id: 'cb_ilova_1',
            from: { id: 700101, username: 'talaba1_tg', first_name: 'Talaba' },
            message: { message_id: 42, chat: { id: 700101, type: 'private' } },
            data: `sayt:ilova_kirish:ok:${tgBoshla.token}`,
          },
        },
      }),
    )
    const kirishXabar = mockState.sentTelegram.at(-1)
    assert.ok(kirishXabar.matn.includes('asosiy sahifa'), 'Kirish xabari Profil emas Asosiy sahifa ochilishini aytishi shart!')
    assert.ok(kirishXabar.matn.includes('Endi JDA Kimyo ilovasiga qayting'), 'Ilovaga qaytish matni bo‘lishi shart!')
    assert.ok(!kirishXabar.matn.includes('profilingiz avtomatik ochiladi'))
    assert.equal(kirishXabar.qoshimcha?.havola, undefined, 'Kirish xabarida qaytish havolasi/tugmasi bo‘lmasligi shart!')
    assert.equal(kirishXabar.qoshimcha?.havolalar, undefined, 'Kirish xabarida inline havolalar bo‘lmasligi shart!')
    assert.equal(kirishXabar.qoshimcha?.klaviatura, true)

    // --- B2.1 (2-oqim): Profil -> Ulash (/start <KOD>) -> qaytish tugmasisiz toza xabar yuboradi va ulanish yangilanadi ---
    mockState.sentTelegram.length = 0
    db._state.telegramKodlar.set('KOD77788', {
      id: 'tk_1',
      userId: 'u_yangi',
      kod: 'KOD77788',
      amalQiladi: new Date(Date.now() + 10 * 60_000),
    })

    await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          message: {
            chat: { id: 888999, type: 'private' },
            from: { id: 888999, username: 'yangi_ulandi', first_name: 'Yangi' },
            text: '/start KOD77788',
          },
        },
      }),
    )
    const ulashXabar = mockState.sentTelegram.at(-1)
    assert.ok(ulashXabar?.matn.includes('Telegram hisobingiz ulandi'), 'Profil -> Ulash tasdiqlanganda ulanish xabari yuborilishi shart!')
    assert.ok(ulashXabar?.matn.includes('Endi JDA Kimyo ilovasiga qayting'), 'Ulash xabarida ilovaga qaytish ko‘rsatmasi bo‘lishi shart!')
    assert.equal(ulashXabar.qoshimcha?.havola, undefined, 'Ulash xabarida inline qaytish havolasi bo‘lmasligi shart!')
    assert.equal(ulashXabar.qoshimcha?.havolalar, undefined, 'Ulash xabarida inline qaytish tugmalari bo‘lmasligi shart!')
    assert.equal(ulashXabar.qoshimcha?.klaviatura, true)

    mockState.session = { user: { id: 'u_yangi', role: 'student' } }
    const uYangiHolat = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(uYangiHolat.user.telegramUlanish.username, 'yangi_ulandi')
    assert.equal(uYangiHolat.sinovHuquqi.mumkin, true)

    // --- Kengaytirilgan B6: 2 ta eslatma toggle alohida saqlanishi, 4 xil kanal + rozilik ajratilishi va e'lonlar sanoqlari ---
    await db.kursAzolik.upsert({
      where: { kursId_userId: { kursId: 'kurs_b', userId: 'u_yangi' } },
      create: { kursId: 'kurs_b', userId: 'u_yangi', holat: 'faol', manba: 'karta_chek', tugashAt: new Date(Date.now() + 30 * 86400_000) },
      update: {},
    })

    // 1) Kunlik va test eslatmalarini ALOHIDA-ALOHIDA saqlash va qayta kirganda tiklanishi
    await pushRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'sozlama', ilovaKreativEslatma: false },
      }),
    )
    let pGet = await (await pushRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push'))).json()
    assert.equal(pGet.ilovaKreativEslatma, false)
    assert.equal(pGet.ilovaTestEslatma, true, 'Faqat kunlik eslatma o‘chirilganda test eslatmasi yoqilgan qolishi shart!')

    await pushRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'sozlama', ilovaTestEslatma: false },
      }),
    )
    pGet = await (await pushRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push'))).json()
    assert.equal(pGet.ilovaKreativEslatma, false)
    assert.equal(pGet.ilovaTestEslatma, false)

    // 2) Kanal 1: Faqat Telegram (pushObunaSoni=0, telegramUlangan=true, telegramXabarlar=true)
    assert.equal(pGet.pushObunaSoni, 0)
    assert.equal(pGet.telegramUlangan, true)
    assert.equal(pGet.telegramXabarlar, true)
    assert.equal(pGet.sinovYuborishMumkin, true)

    mockState.sentTelegram.length = 0
    mockState.sentWebPush.length = 0
    const sinovFaqatTg = await (
      await pushRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'sinov' },
        }),
      )
    ).json()
    assert.equal(sinovFaqatTg.success, true)
    assert.equal(sinovFaqatTg.tgYuborildi, true)
    assert.equal(sinovFaqatTg.pushYuborildi, 0)

    // 3) Kanal 2: Hech biri faol emas — Telegram ulangan, AMMO xabar olishga rozilik o'chirilgan (xabarlar: false)
    db._state.users.get('u_yangi').telegramUlanish.xabarlar = false
    pGet = await (await pushRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push'))).json()
    assert.equal(pGet.telegramUlangan, true, 'Telegram hisobi ulangan holat saqlanishi shart')
    assert.equal(pGet.telegramXabarlar, false, 'Xabar olish roziligi alohida false qaytishi shart')
    assert.equal(pGet.sinovYuborishMumkin, false)

    const sinovKanalYoq = await pushRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'sinov' },
      }),
    )
    assert.equal(sinovKanalYoq.status, 400)

    // 4) Kanal 3: Faqat telefon Web Push (pushObunaSoni=1, telegramXabarlar=false)
    const testEndpoint = 'https://fcm.googleapis.com/fcm/send/test-device-endpoint-12345'
    const subRes = await (
      await pushRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'user-agent': 'Chrome Test' },
          body: {
            amal: 'obuna',
            subscription: {
              endpoint: testEndpoint,
              keys: { p256dh: 'p256dh_test_key_1234567890', auth: 'auth_key_12345' },
            },
          },
        }),
      )
    ).json()
    assert.equal(subRes.obunaSoni, 1)

    const sinovFaqatTel = await (
      await pushRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'sinov' },
        }),
      )
    ).json()
    assert.equal(sinovFaqatTel.success, true)
    assert.equal(sinovFaqatTel.pushYuborildi, 1)
    assert.equal(sinovFaqatTel.tgYuborildi, false)

    // 5) Kanal 4: Ikkala kanal ham faol (pushObunaSoni=1, telegramXabarlar=true) -> sinov limitini tozalab yuboramiz
    await db.sorovLimit.deleteMany()
    db._state.users.get('u_yangi').telegramUlanish.xabarlar = true
    const sinovIkkala = await (
      await pushRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'sinov' },
        }),
      )
    ).json()
    assert.equal(sinovIkkala.success, true)
    assert.equal(sinovIkkala.pushYuborildi, 1)
    assert.equal(sinovIkkala.tgYuborildi, true)

    // 6) Oxirgi qurilma uzilganda pushObunaSoni=0 ga tushadi, telegramUlanish.xabarlar esa o'z holida (true) qoladi!
    const uzishRes = await (
      await pushRoute.DELETE(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/push', {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: { endpoint: testEndpoint },
        }),
      )
    ).json()
    assert.equal(uzishRes.pushObunaSoni, 0)
    const hUzilgach = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hUzilgach.bildirishnomaKanallari.pushObunaSoni, 0)
    assert.equal(hUzilgach.bildirishnomaKanallari.telegramUlangan, true)
    assert.equal(hUzilgach.bildirishnomaKanallari.telegramXabarlar, true)

    // 7) Yuqori panel oqilmaganElonlarSoni vs Profil elonTanishilgan / elonJami bir xil filtrda (begona kurs_c kirmaydi!)
    db._state.elonlar.set('e_global', { id: 'e_global', kursId: null, sarlavha: 'Umumiy', matn: 'M1', turi: 'yangilik', faol: true, pin: true, createdAt: new Date() })
    db._state.elonlar.set('e_kurs_b', { id: 'e_kurs_b', kursId: 'kurs_b', sarlavha: 'Organika', matn: 'M2', turi: 'muhim', faol: true, pin: false, createdAt: new Date() })
    db._state.elonlar.set('e_begona_c', { id: 'e_begona_c', kursId: 'kurs_c', sarlavha: 'Begona', matn: 'M3', turi: 'oddiy', faol: true, pin: false, createdAt: new Date() })

    const hElon1 = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hElon1.kursProfilStat.elonJami, 2, 'Begona kurs_c e’loni kirmasligi shart')
    assert.equal(hElon1.kursProfilStat.elonTanishilgan, 0)
    assert.equal(hElon1.oqilmaganElonlarSoni, 2)
    assert.equal(hElon1.oqilmaganElonlarSoni + hElon1.kursProfilStat.elonTanishilgan, hElon1.kursProfilStat.elonJami)

    await elonTasdiqRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/elon/tasdiq', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { elonId: 'e_global' },
      }),
    )
    const hElon2 = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(hElon2.kursProfilStat.elonJami, 2)
    assert.equal(hElon2.kursProfilStat.elonTanishilgan, 1)
    assert.equal(hElon2.oqilmaganElonlarSoni, 1)
    assert.equal(hElon2.oqilmaganElonlarSoni + hElon2.kursProfilStat.elonTanishilgan, hElon2.kursProfilStat.elonJami)
  })

  test('B9 (X1, X3, X4, X5, X6, X7, X8): Toshkent duel kun chegarasi (max 45 XP + xpSababi), 60% TOP-5 filtri, 10 XP bonus ajratilishi, yopilgan TOP-5 kutilayotganXp=0, Profil=Reyting Kurs XP va yangiBerilganXp', async () => {
    // --- X1: Toshkent kalendar kuni DateTime oralig'i (5 soatlik siljish yo'qligi, 01:30 Toshkent = 20:30 UTC kechagi sana) ---
    const tungiToshkent = new Date('2026-12-12T20:30:00.000Z') // Toshkentda 2026-12-13 01:30!
    const oraliq = toshkentKunOraligi(tungiToshkent)
    assert.equal(oraliq.kalit, '2026-12-13')
    assert.equal(oraliq.boshi.toISOString(), '2026-12-12T19:00:00.000Z')
    assert.equal(oraliq.oxiri.toISOString(), '2026-12-13T19:00:00.000Z')
    assert.ok(tungiToshkent >= oraliq.boshi && tungiToshkent < oraliq.oxiri)

    // --- X3: reytingTartibla 0%, 50%, 60%, 80% va yetishmagan ma'lumotni 100% deb olmaydi ---
    const t0 = new Date('2026-12-10T10:00:00Z')
    const saralangan = reytingTartibla([
      { id: 'r_0', holat: 'yakunlandi', urinishRaqami: 1, ball: 0, jamiSavollar: 20, foiz: 0, yakunlanganVaqt: t0 },
      { id: 'r_50', holat: 'yakunlandi', urinishRaqami: 1, ball: 10, jamiSavollar: 20, foiz: 50, yakunlanganVaqt: t0 },
      { id: 'r_missing', holat: 'yakunlandi', urinishRaqami: 1, ball: 10, yakunlanganVaqt: t0 }, // foiz ham, jamiSavollar ham yo'q!
      { id: 'r_60', holat: 'yakunlandi', urinishRaqami: 1, ball: 12, jamiSavollar: 20, foiz: 60, yakunlanganVaqt: t0 },
      { id: 'r_80', holat: 'yakunlandi', urinishRaqami: 1, ball: 16, jamiSavollar: 20, foiz: 80, yakunlanganVaqt: t0 },
    ])
    assert.deepEqual(
      saralangan.map((x) => x.id),
      ['r_80', 'r_60'],
      '0%, 50% va ma’lumoti yetishmagan yozuvlar TOP-5 reytingiga kirmasligi shart!',
    )

    // --- X4: 80->80->80, 50->80->80 va 80->50->80 holatlarida qaytaBonusMumkin vs kalitOchiq/darsOtdi ---
    const h80_1 = testOzlashtirishHolati([{ urinishRaqami: 1, holat: 'yakunlandi', foiz: 80 }], { ketmaKet: true, otishFoiz: 80, kerakliSoni: 3 })
    assert.equal(h80_1.qaytaBonusMumkin, false, '1-urinishda 80% olganga qayta +10 XP bonus va’da qilinmasligi shart')
    assert.equal(h80_1.kalitOchiq, false)
    assert.equal(h80_1.darsOtdi, false)

    const h80_3 = testOzlashtirishHolati(
      [
        { urinishRaqami: 1, holat: 'yakunlandi', foiz: 80 },
        { urinishRaqami: 2, holat: 'yakunlandi', foiz: 80 },
        { urinishRaqami: 3, holat: 'yakunlandi', foiz: 80 },
      ],
      { ketmaKet: true, otishFoiz: 80, kerakliSoni: 3 },
    )
    assert.equal(h80_3.qaytaBonusMumkin, false)
    assert.equal(h80_3.kalitOchiq, true)
    assert.equal(h80_3.darsOtdi, true)

    const h50_1 = testOzlashtirishHolati([{ urinishRaqami: 1, holat: 'yakunlandi', foiz: 50 }], { ketmaKet: true, otishFoiz: 80, kerakliSoni: 3 })
    assert.equal(h50_1.qaytaBonusMumkin, true)
    const h50_80 = testOzlashtirishHolati(
      [
        { urinishRaqami: 1, holat: 'yakunlandi', foiz: 50 },
        { urinishRaqami: 2, holat: 'yakunlandi', foiz: 80 },
      ],
      { ketmaKet: true, otishFoiz: 80, kerakliSoni: 3 },
    )
    assert.equal(h50_80.qaytaBonusMumkin, false, '50->80 da +10 XP olingach 3-urinishda yana bonus chiqmasligi shart')
    assert.equal(h50_80.darsOtdi, false)

    const h80_50 = testOzlashtirishHolati(
      [
        { urinishRaqami: 1, holat: 'yakunlandi', foiz: 80 },
        { urinishRaqami: 2, holat: 'yakunlandi', foiz: 50 },
      ],
      { ketmaKet: true, otishFoiz: 80, kerakliSoni: 3 },
    )
    assert.equal(h80_50.qaytaBonusMumkin, false, '80->50 da avval 80% bo‘lgani uchun bonus chiqmasligi shart')

    // Kurs otishFoiz=70 bo'lsa ham +10 XP bonus chegarasi (80%) bilan aralashmaydi
    const hCustom75 = testOzlashtirishHolati([{ urinishRaqami: 1, holat: 'yakunlandi', foiz: 75 }], { ketmaKet: false, otishFoiz: 70, kerakliSoni: 1 })
    assert.equal(hCustom75.darsOtdi, true)
    assert.equal(hCustom75.qaytaBonusMumkin, true)

    // --- X5: jonliTop5Tuz tekshirilgan va mukofotsiz yopilgan urinishga kutilayotganXp: 0 va mukofotHolati: 'berilmadi' beradi ---
    const jonliX5 = jonliTop5Tuz({
      urinishlar: [
        { id: 'ux_1', userId: 'uA', holat: 'yakunlandi', urinishRaqami: 1, ball: 18, jamiSavollar: 20, foiz: 90, sarflanganSoniya: 50, yakunlanganVaqt: t0, mukofotTekshirildi: true },
        { id: 'ux_2', userId: 'uB', holat: 'yakunlandi', urinishRaqami: 1, ball: 16, jamiSavollar: 20, foiz: 80, sarflanganSoniya: 60, yakunlanganVaqt: t0, mukofotTekshirildi: true },
      ],
      mukofotlar: [{ userId: 'uA', orin: 2, xp: 80, olinganVaqt: new Date() }],
      joriyUserId: 'uB',
      hozir: new Date('2026-12-12T10:00:00Z'),
    })
    assert.equal(jonliX5.top5[0].kutilayotganXp, 0)
    assert.equal(jonliX5.top5[0].mukofotHolati, 'berildi')
    assert.equal(jonliX5.top5[0].joriyJadvalOrni, 1)
    assert.equal(jonliX5.top5[0].tarixiyOrin, 2)
    assert.equal(jonliX5.top5[1].kutilayotganXp, 0, 'Yakunlangan mukofotsiz urinishga 80/100 kutilayotgan XP chiqmasligi shart!')
    assert.equal(jonliX5.top5[1].mukofotHolati, 'berilmadi')
    assert.equal(jonliX5.joriyOrin.kutilayotganXp, 0)
    assert.equal(jonliX5.joriyOrin.mukofotHolati, 'berilmadi')

    // --- X1 + X6 + X7 + X8 runtime API sinovi ---
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    for (const id of ['u_talaba3', 'u_talaba4', 'u_talaba5']) {
      db._state.users.set(id, {
        id,
        userId: 2000 + Number(id.slice(-1)),
        username: id,
        fullName: id,
        email: `${id}@example.com`,
        role: 'student',
        isBanned: false,
      })
    }
    for (const uid of ['u_talaba1', 'u_talaba2', 'u_talaba3', 'u_talaba4', 'u_talaba5']) {
      await db.kursAzolik.upsert({
        where: { kursId_userId: { kursId: 'kurs_b', userId: uid } },
        create: { kursId: 'kurs_b', userId: uid, holat: 'faol', manba: 'admin', tugashAt: null },
        update: {},
      })
    }

    // 1 ta savolli duel helper — kuniga max 45 XP va xpSababi (bir_xil_raqib, kunlik_limit, taslim)
    const birSavol = [
      {
        id: 'dq_1',
        testId: 't_x9',
        sourceTestId: 't_x9',
        mavzuNomi: 'Organika',
        matn: 'Metan formulasi?',
        variantlar: [{ id: 'a', matn: 'CH4' }, { id: 'b', matn: 'C2H6' }],
        togriId: 'a',
      },
    ]
    async function duelOynat(id, raqibId, { taslim = false } = {}) {
      await db.kursDuel.create({
        data: {
          id,
          kod: id.slice(-6).toUpperCase(),
          kursId: 'kurs_b',
          turi: 'dost',
          holat: 'jarayonda',
          birinchiUserId: 'u_talaba1',
          ikkinchiUserId: raqibId,
          savollar: birSavol,
          savolSoni: 1,
          harSavolSoniya: 45,
          joriyIndeks: 0,
          boshlanganAt: new Date(Date.now() - 5_000),
          savolBoshlandiAt: new Date(Date.now() - 5_000),
        },
      })
      if (taslim) {
        mockState.session = { user: { id: raqibId, role: 'student' } }
        return (
          await duelRoute.POST(
            sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/duel', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: { amal: 'bekor', duelId: id },
            }),
          )
        ).json()
      }
      mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
      await duelRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/duel', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'javob', duelId: id, indeks: 0, varId: 'a' },
        }),
      )
      mockState.session = { user: { id: raqibId, role: 'student' } }
      await duelRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/duel', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'javob', duelId: id, indeks: 0, varId: 'b' },
        }),
      )
      mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
      return (await duelRoute.GET(sorovYasa(`https://www.jdakimyo.uz/api/ilova/kurs/duel?id=${id}`))).json()
    }

    const d1 = await duelOynat('dl_x_1', 'u_talaba2')
    assert.equal(d1.duel.berilganXp, 15)
    assert.equal(d1.duel.xpSababi, 'berildi')

    const dBirXil = await duelOynat('dl_x_2', 'u_talaba2')
    assert.equal(dBirXil.duel.berilganXp, 0)
    assert.equal(dBirXil.duel.xpSababi, 'bir_xil_raqib')

    const dTaslim = await duelOynat('dl_x_taslim', 'u_talaba3', { taslim: true })
    assert.equal(dTaslim.duel.berilganXp, 0)
    assert.equal(dTaslim.duel.xpSababi, 'taslim')

    const d2 = await duelOynat('dl_x_3', 'u_talaba3')
    const d3 = await duelOynat('dl_x_4', 'u_talaba4')
    const dLimit = await duelOynat('dl_x_5', 'u_talaba5')
    assert.equal(d2.duel.berilganXp, 15)
    assert.equal(d3.duel.berilganXp, 15)
    assert.equal(dLimit.duel.berilganXp, 0, 'Kuniga 45 XP dan ortiq duel XP berilmasligi shart!')
    assert.equal(dLimit.duel.xpSababi, 'kunlik_limit')

    // --- X3 + X7 + X8: 50% natijaga bonus taymeri chiqmasligi, yangiBerilganXp vs olinganXp va arxivlangan testda Profil=Reyting Kurs XP ---
    db._state.mavzuTestlar.set('t_50_test', {
      id: 't_50_test',
      kursId: 'kurs_b',
      slug: 'nazorat-50',
      nomi: 'Nazorat 50%',
      mavzuNomi: 'Alkanlar',
      darsRaqam: 1,
      tartib: 1,
      holat: 'faol',
      vaqtDaqiqa: 20,
      urinishXp: 20,
      aralashtir: false,
      izohKorsat: true,
      savolBankDanSoni: 0,
      savollar: [
        { id: 'q1', matn: 'S1', variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }], togriId: 'a' },
        { id: 'q2', matn: 'S2', variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }], togriId: 'a' },
      ],
    })
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const b50 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'boshlash', testId: 't_50_test' },
        }),
      )
    ).json()
    const saqla = (avvalgiJavoblar, javoblar) => testRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: { amal: 'saqlash', urinishId: b50.urinish.id, avvalgiJavoblar, javoblar },
      }))
    assert.equal((await saqla({}, { q1: 'a' })).status, 200)
    assert.equal((await saqla({}, { q1: 'a' })).status, 200)
    assert.equal((await saqla({}, { q1: 'b' })).status, 409)
    assert.equal(db._state.mavzuUrinishlar.get(b50.urinish.id).javoblar.q1, 'a')
    const y50 = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'yakunlash', urinishId: b50.urinish.id, javoblar: { q1: 'a', q2: 'b' } },
        }),
      )
    ).json()
    assert.equal(y50.yangiYakunlandimi, true)
    assert.equal(y50.yangiBerilganXp, 20)
    assert.equal(y50.olinganXp, 20)

    // X8: Takroriy yakunlash so'rovi berilganXp=0, yangiBerilganXp=0, olinganXp=20 qaytaradi
    const y50Takror = await (
      await testRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: { amal: 'yakunlash', urinishId: b50.urinish.id, javoblar: { q1: 'a', q2: 'b' } },
        }),
      )
    ).json()
    assert.equal(y50Takror.yangiYakunlandimi, false)
    assert.equal(y50Takror.berilganXp, 0)
    assert.equal(y50Takror.yangiBerilganXp, 0)
    assert.equal(y50Takror.olinganXp, 20)

    // X3: 50% (1/2) natija uchun holat.kursProfilStat.kutilayotganTop bo'sh bo'lishi shart!
    const h50Tek = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    assert.equal(h50Tek.kursProfilStat.kutilayotganTop.length, 0, '50% natijaga TOP-5 taymeri chiqmasligi shart!')

    // X7: Test arxivlanganda (holat: 'yopiq') u o'ynaladigan testlardan yashiriladi, lekin Profil Kurs XP === Reyting Kurs XP qoladi!
    db._state.mavzuTestlar.get('t_50_test').holat = 'yopiq'
    const hArxiv = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    const reytArxiv = await (await reytingRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/reyting?kursId=kurs_b'))).json()
    assert.equal(h50Tek.kursProfilStat.yechilganTest, 1)
    assert.equal(h50Tek.kursProfilStat.ozlashtirilganTest, 0)
    assert.equal(h50Tek.kursProfilStat.ortachaFoiz, 50)
    assert.equal(h50Tek.kursProfilStat.engYaxshiFoiz, 50)
    assert.equal(hArxiv.testlar.length, 0)
    assert.equal(hArxiv.kursProfilStat.yechilganTest, 0)
    assert.equal(hArxiv.kursProfilStat.jamiTest, 0)
    assert.equal(hArxiv.kursProfilStat.ortachaFoiz, 0)
    assert.equal(hArxiv.kursProfilStat.engYaxshiFoiz, 0)
    assert.equal(hArxiv.kursProfilStat.oxirgiTestlar[0].testId, 't_50_test')
    assert.equal(hArxiv.kursProfilStat.kursXp, 45 + 20)
    assert.equal(reytArxiv.umumiyReyting.find((r) => r.userId === 'u_talaba1').kursXp, hArxiv.kursProfilStat.kursXp)

    // --- X2 (A variant): Shaxsiy 24 soatlik kesimda 1-kungi A (14/20) va 3-kungi B (18/20) ham o'z kesimidagi 1-o'rin (+100 XP) mukofotini oladi ---
    db._state.mavzuTestlar.set('t_x2_top5', {
      id: 't_x2_top5',
      kursId: 'kurs_b',
      slug: 'top5-shaxsiy-kesim',
      nomi: 'TOP-5 shaxsiy kesim testi',
      mavzuNomi: 'Alkenlar',
      darsRaqam: 2,
      tartib: 2,
      holat: 'faol',
      vaqtDaqiqa: 20,
      urinishXp: 20,
      aralashtir: false,
      izohKorsat: true,
      savolBankDanSoni: 0,
      savollar: [],
    })
    const kun1 = new Date('2026-12-01T10:00:00.000Z')
    const kun2 = new Date('2026-12-02T11:00:00.000Z')
    const kun3 = new Date('2026-12-03T10:00:00.000Z')
    const kun4 = new Date('2026-12-04T11:00:00.000Z')

    // 1-kun: A (u_talaba1) 14/20 (70%) oladi
    await db.kursMavzuUrinish.create({
      data: {
        id: 'ur_x2_a',
        testId: 't_x2_top5',
        userId: 'u_talaba1',
        urinishRaqami: 1,
        holat: 'yakunlandi',
        ball: 14,
        jamiSavollar: 20,
        foiz: 70,
        sarflanganSoniya: 120,
        yakunlandiXP: 20,
        mukofotTekshirildi: false,
        boshlanganVaqt: new Date(kun1.getTime() - 120_000),
        yakunlanganVaqt: kun1,
      },
    })

    // 2-kun: A ning 24 soatlik kesimi yopiladi -> A o'z kesimida #1 (+100 XP) oladi
    const hisobKun2 = await top5MukofotlarniHisobla({ testId: 't_x2_top5', hozir: kun2 })
    assert.equal(hisobKun2.berilganMukofotlar, 1)
    assert.equal(hisobKun2.jamiXp, 100)

    // 3-kun: B (u_talaba2) kirib 18/20 (90%) oladi
    await db.kursMavzuUrinish.create({
      data: {
        id: 'ur_x2_b',
        testId: 't_x2_top5',
        userId: 'u_talaba2',
        urinishRaqami: 1,
        holat: 'yakunlandi',
        ball: 18,
        jamiSavollar: 20,
        foiz: 90,
        sarflanganSoniya: 95,
        yakunlandiXP: 20,
        mukofotTekshirildi: false,
        boshlanganVaqt: new Date(kun3.getTime() - 95_000),
        yakunlanganVaqt: kun3,
      },
    })

    // 4-kun: B ning 24 soatlik kesimi yopiladi -> A variantga ko'ra B ham o'z kesimida #1 (+100 XP) oladi!
    const hisobKun4 = await top5MukofotlarniHisobla({ testId: 't_x2_top5', hozir: kun4 })
    assert.equal(hisobKun4.berilganMukofotlar, 1, 'X2 (A variant): 3-kungi B ham o‘z 24s kesimida 1-o‘rin mukofotini olishi shart!')
    assert.equal(hisobKun4.jamiXp, 100)

    // Idempotentlik: qayta hisoblash 3 marta chaqirilganda ham 0 XP va jami mukofotlar o'zgarmaydi
    for (let i = 0; i < 3; i += 1) {
      const qayta = await top5MukofotlarniHisobla({ testId: 't_x2_top5', hozir: new Date(kun4.getTime() + (i + 1) * 3600_000) })
      assert.equal(qayta.berilganMukofotlar, 0)
      assert.equal(qayta.jamiXp, 0)
    }

    // Bir testda bir o'quvchiga ikkinchi marta mukofot yozishga urinish P2002 bilan rad etiladi
    await assert.rejects(
      () =>
        db.kursTopMukofot.create({
          data: {
            testId: 't_x2_top5',
            userId: 'u_talaba1',
            urinishId: 'ur_x2_a',
            orin: 2,
            xp: 80,
            kesimVaqti: kun2,
          },
        }),
      (err) => err?.code === 'P2002',
    )

    // X5 + X2 integratsiyasi: jonli test reytingida B #1 (tarixiy #1, +100 XP), A #2 ga tushgan bo'lsa ham tarixiy #1 (+100 XP) saqlanadi!
    const mavzuReyt = await kursTestReytinginiOl({ testId: 't_x2_top5', joriyUserId: 'u_talaba1' })
    assert.equal(mavzuReyt.top5[0].userId, 'u_talaba2')
    assert.equal(mavzuReyt.top5[0].joriyJadvalOrni, 1)
    assert.equal(mavzuReyt.top5[0].tarixiyOrin, 1)
    assert.equal(mavzuReyt.top5[0].olinganMukofot.xp, 100)
    assert.equal(mavzuReyt.top5[1].userId, 'u_talaba1')
    assert.equal(mavzuReyt.top5[1].joriyJadvalOrni, 2)
    assert.equal(mavzuReyt.top5[1].tarixiyOrin, 1)
    assert.equal(mavzuReyt.top5[1].olinganMukofot.xp, 100)
    assert.equal(mavzuReyt.top5[1].kutilayotganXp, 0)

    // X7 yakuniy tekshiruv: A uchun ham, B uchun ham Profil Kurs XP === Reyting Kurs XP
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const hYakunA = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const hYakunB = await (await holatRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/holat'))).json()
    const reytYakun = await (await reytingRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/reyting?kursId=kurs_b'))).json()

    assert.equal(hYakunA.kursProfilStat.kursXp, 45 + 20 + 20 + 100) // duel 45 + 2 ta test 40 + TOP-5 100 = 185
    assert.equal(hYakunB.kursProfilStat.kursXp, 20 + 100) // 1 ta test 20 + TOP-5 100 = 120
    const qatorA = reytYakun.umumiyReyting.find((r) => !r.menmi)
    const qatorB = reytYakun.umumiyReyting.find((r) => r.menmi && r.userId === 'u_talaba2')
    assert.equal(qatorA.userId, null)
    assert.equal(qatorA.kursXp, hYakunA.kursProfilStat.kursXp)
    assert.equal(qatorB.kursXp, hYakunB.kursProfilStat.kursXp)
  })

  test('Telegram ulanishi xavfsizlik auditi: admin blok, jim overwrite taqiqi, /uzish token bekor qilishi va GET channel-binding', async () => {
    const db = yaratToLiqIlovaMock()
    mockState.prisma = db
    mockState.telegramConfigured = true
    process.env.TELEGRAM_BOT_TOKEN = 'test-tg-token'
    process.env.TELEGRAM_WEBHOOK_SIR = 'test-tg-secret'

    // 1. Admin/Superadmin Telegram orqali parolsiz ilova kirishini boshlasa bloklanadi va token bekor bo'ladi
    const adminTgStart = await (
      await authRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.81' },
          body: { amal: 'tg_boshla' },
        }),
      )
    ).json()
    assert.equal(adminTgStart.success, true)

    await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          message: {
            chat: { id: 900999, type: 'private' },
            from: { id: 900999, username: 'ustoz_tg', first_name: 'Admin' },
            text: `/start ilova_${adminTgStart.token}`,
          },
        },
      }),
    )
    const adminXabar = mockState.sentTelegram.at(-1)
    assert.ok(adminXabar.matn.includes('Admin va moderator hisoblari'), 'Admin parolsiz Telegram kirishi bloklanishi shart!')
    const adminYozuv = [...db._state.kirishKodlar.values()].find((k) => k.token === adminTgStart.token)
    assert.equal(adminYozuv.holat, 'bekor')

    // 2. GET /api/ilova/kurs/auth?token= begona yoki kalitsiz brauzerga telegram token holati va tgUsername sizdirmaydi
    const talabaTgStart = await (
      await authRoute.POST(
        sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.82' },
          body: { amal: 'tg_boshla' },
        }),
      )
    ).json()
    const kalitsizPoll = await (
      await authRoute.GET(
        sorovYasa(`https://www.jdakimyo.uz/api/ilova/kurs/auth?token=${talabaTgStart.token}`),
      )
    ).json()
    assert.equal(kalitsizPoll.holat, 'topilmadi')
    assert.equal(kalitsizPoll.tgUsername, undefined)

    const togriPoll = await (
      await authRoute.GET(
        sorovYasa(`https://www.jdakimyo.uz/api/ilova/kurs/auth?token=${talabaTgStart.token}`, {
          headers: { cookie: `jda_ilova_kalit=${encodeURIComponent(talabaTgStart.mijozKalit)}` },
        }),
      )
    ).json()
    assert.equal(togriPoll.holat, 'kutilmoqda')

    // 3. bogla() allaqachon boshqa Telegramga ulangan hisobni jim ustidan yozmaydi
    db._state.users.get('u_talaba1').emailVerified = new Date()
    db._state.telegramKodlar.set('HIJACK99', {
      id: 'tk_hijack',
      userId: 'u_talaba1', // allaqachon chatId=700101 ga ulangan
      kod: 'HIJACK99',
      amalQiladi: new Date(Date.now() + 10 * 60_000),
    })
    await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          message: {
            chat: { id: 555444, type: 'private' },
            from: { id: 555444, username: 'begona_tg', first_name: 'Begona' },
            text: '/start HIJACK99',
          },
        },
      }),
    )
    const hijackXabar = mockState.sentTelegram.at(-1)
    assert.ok(hijackXabar.matn.includes('allaqachon boshqa Telegram ulangan'))
    const talaba1 = await db.telegramUlanish.findUnique({ where: { userId: 'u_talaba1' } })
    assert.equal(talaba1.chatId, '700101', 'Mavjud Telegram ulanishi o‘zgarmasligi shart!')

    // 4. /uzish tasdiq kutilayotgan Telegram kirish tokenlarini bekor qiladi va 2-marta bosilsa ham yiqilmaydi
    const talaba1Yozuv = [...db._state.kirishKodlar.values()].find((k) => k.token === talabaTgStart.token)
    talaba1Yozuv.holat = 'tasdiqlangan'
    talaba1Yozuv.userId = 'u_talaba1'
    talaba1Yozuv.chatId = '700101'

    await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          message: {
            chat: { id: 700101, type: 'private' },
            from: { id: 700101, username: 'talaba1_tg', first_name: 'Talaba' },
            text: '/uzish tasdiq',
          },
        },
      }),
    )
    assert.equal(talaba1Yozuv.holat, 'bekor', 'Telegram uzilganda faol kirish tokeni bekor bo‘lishi shart!')
    assert.equal(await db.telegramUlanish.findUnique({ where: { userId: 'u_talaba1' } }), null)

    // 2-marta /uzish tasdiq — crash bermaydi (idempotent deleteMany)
    const ikkinchiUzish = await tgWebhookRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/telegram/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-telegram-bot-api-secret-token': 'test-tg-secret',
        },
        body: {
          message: {
            chat: { id: 700101, type: 'private' },
            from: { id: 700101, username: 'talaba1_tg', first_name: 'Talaba' },
            text: '/uzish tasdiq',
          },
        },
      }),
    )
    assert.equal(ikkinchiUzish.status, 200)
  })
})

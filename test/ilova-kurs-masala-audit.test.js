import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')
const { savollarKalitXeshi, kalitMos } = await import('../lib/ilova-masala-ombor.js')
const masalaRoute = await import('../app/api/ilova/kurs/masala/route.js')
const adminMasalaRoute = await import('../app/api/admin/ilova-kurs/masala/route.js')
const { MASALA_RANG, birinchiJsonObyektniAjrat, foydalanuvchiMatniniTozala, daftarRasmlariniTekshir } = await import(
  '../lib/ilova-masala-v1.js'
)
const { darsZanjiriniHisobla } = await import('../lib/ilova-zanjir.js')

function pngFaylYasa(hajmBayt = 4096, urug = 1, nom = `daftar-${urug}.png`) {
  const buf = Buffer.alloc(hajmBayt, urug & 0xff)
  // Haqiqiy PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  buf[0] = 0x89
  buf[1] = 0x50
  buf[2] = 0x4e
  buf[3] = 0x47
  buf[4] = 0x0d
  buf[5] = 0x0a
  buf[6] = 0x1a
  buf[7] = 0x0a
  buf.writeUInt32BE(urug >>> 0, Math.min(12, Math.max(8, hajmBayt - 4)))
  return new File([buf], nom, { type: 'image/png' })
}

function jpegFaylYasa(hajmBayt = 4096, urug = 1, nom = `daftar-${urug}.jpg`) {
  const buf = Buffer.alloc(hajmBayt, (urug * 17) & 0xff)
  // Haqiqiy JPEG magic bytes: FF D8 FF E0
  buf[0] = 0xff
  buf[1] = 0xd8
  buf[2] = 0xff
  buf[3] = 0xe0
  buf.writeUInt32BE(urug >>> 0, Math.min(12, Math.max(4, hajmBayt - 4)))
  return new File([buf], nom, { type: 'image/jpeg' })
}

function sorovYasa(url, { method = 'GET', body = null, headers = {}, formData = null, buzilganMultipart = false } = {}) {
  return {
    url,
    method,
    headers: new Headers(headers),
    async json() {
      if (body instanceof Error) throw body
      return body
    },
    async formData() {
      if (buzilganMultipart) throw new TypeError('Failed to parse body as FormData.')
      return formData
    },
  }
}

function multipartSorov(toplamId, fayllar = [], extraHeaders = {}) {
  const fd = new FormData()
  if (toplamId !== null) fd.append('toplamId', toplamId)
  for (const f of fayllar) fd.append('files', f)
  return sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
    method: 'POST',
    headers: { 'content-type': 'multipart/form-data; boundary=auditBoundary', ...extraHeaders },
    formData: fd,
  })
}

function klon(qiymat) {
  if (qiymat instanceof Date) return new Date(qiymat.getTime())
  if (Array.isArray(qiymat)) return qiymat.map(klon)
  if (qiymat && typeof qiymat === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(qiymat)) out[k] = klon(v)
    return out
  }
  return qiymat
}

function vaqtTengmi(a, b) {
  if (!a && !b) return true
  if (!a || !b) return false
  return new Date(a).getTime() === new Date(b).getTime()
}

/**
 * KursMasalaToplam / KursMasalaTopshiriq / KursMasalaNatija uchun haqiqiy atomik tranzaksiya,
 * qulf CAS va ikkilamchi foydalanuvchilar izolatsiyasini saqlovchi in-memory baza.
 */
function yaratMasalaBazaMock({ txXatoRejim = { yoqilgan: false } } = {}) {
  const users = new Map([
    ['u_talaba1', { id: 'u_talaba1', username: 'talaba1', fullName: 'Talaba Bir', email: 't1@example.com', role: 'student', isBanned: false }],
    ['u_talaba2', { id: 'u_talaba2', username: 'talaba2', fullName: 'Talaba Ikki', email: 't2@example.com', role: 'student', isBanned: false }],
    ['u_obunasiz', { id: 'u_obunasiz', username: 'obunasiz', fullName: 'Obunasiz', email: 'no@example.com', role: 'student', isBanned: false }],
    ['u_sinov', { id: 'u_sinov', username: 'sinov', fullName: 'Sinov Talaba', email: 'tr@example.com', role: 'student', isBanned: false }],
    ['u_admin', { id: 'u_admin', username: 'ustoz', fullName: 'Bosh Ustoz', email: 'admin@jdakimyo.uz', role: 'superadmin', isBanned: false }],
    ['u_mod', { id: 'u_mod', username: 'mod', fullName: 'Moderator', email: 'mod@jdakimyo.uz', role: 'moderator', isBanned: false }],
  ])

  const kurs = {
    id: 'kurs_ch1',
    slug: 'kimyo-0-dan-1-chorak',
    nomi: 'Kimyo 0 dan — 1-chorak',
    turkumTuri: 'nazariy',
    tartib: 1,
    faol: true,
    ketmaKet: false,
    otishFoiz: 80,
    quizKetmaKetSoni: 3,
    sinovMuddatKun: 3,
    sinovDarsChegarasi: 3,
  }

  const azoliklar = [
    { id: 'az1', userId: 'u_talaba1', kursId: 'kurs_ch1', holat: 'faol', manba: 'payme', tugashAt: null, kurs },
    { id: 'az2', userId: 'u_talaba2', kursId: 'kurs_ch1', holat: 'faol', manba: 'payme', tugashAt: null, kurs },
    {
      id: 'az_sinov',
      userId: 'u_sinov',
      kursId: 'kurs_ch1',
      holat: 'faol',
      manba: 'trial',
      sinovDarsChegarasi: 3,
      tugashAt: new Date(Date.now() + 86_400_000),
      kurs,
    },
  ]

  const savollar = [
    {
      id: 'sav1',
      toplamId: 'mt_audit_1',
      raqam: 1,
      usulRaqami: 1,
      shartMatn: '0.2 mol NaOH massasini toping',
      togriKalit: '8 g',
      asosiySon: 8,
      birlik: 'g',
      muqobilKalitlar: [],
      daftarYechimRasmUrl: 'https://cdn.jdakimyo.uz/yechim-1.png',
      daftarYechimMatn: 'm = 0.2 * 40 = 8 g',
      namunaMasalasi: null,
    },
    {
      id: 'sav2',
      toplamId: 'mt_audit_1',
      raqam: 2,
      usulRaqami: 1,
      shartMatn: '0.5 mol H2 hajmini (n.sh.) toping',
      togriKalit: '11.2 L',
      asosiySon: 11.2,
      birlik: 'l',
      muqobilKalitlar: [],
      daftarYechimRasmUrl: 'https://cdn.jdakimyo.uz/yechim-2.png',
      daftarYechimMatn: 'V = 0.5 * 22.4 = 11.2 L',
      namunaMasalasi: null,
    },
    {
      id: 'sav3',
      toplamId: 'mt_audit_1',
      raqam: 3,
      usulRaqami: 2,
      shartMatn: 'Temir oksidi formulasini toping',
      togriKalit: 'Fe3O4',
      asosiySon: null,
      birlik: null,
      muqobilKalitlar: [],
      daftarYechimRasmUrl: null,
      daftarYechimMatn: 'n(Fe):n(O) = 3:4 -> Fe3O4',
      namunaMasalasi: null,
    },
    {
      id: 'sav4',
      toplamId: 'mt_audit_1',
      raqam: 4,
      usulRaqami: 2,
      shartMatn: '1 mol CO2 massasini toping',
      togriKalit: '44 g',
      asosiySon: 44,
      birlik: 'g',
      muqobilKalitlar: [],
      daftarYechimRasmUrl: 'https://cdn.jdakimyo.uz/yechim-4.png',
      daftarYechimMatn: 'm = 1 * 44 = 44 g',
      namunaMasalasi: null,
    },
    {
      id: 'sav5',
      toplamId: 'mt_audit_1',
      raqam: 5,
      usulRaqami: 3,
      shartMatn: 'Oltingugurt elektron konfiguratsiyasi',
      togriKalit: '[Ne] 3s2 3p4',
      asosiySon: null,
      birlik: null,
      muqobilKalitlar: [],
      daftarYechimRasmUrl: null,
      daftarYechimMatn: '16S: [Ne] 3s2 3p4',
      namunaMasalasi: null,
    },
  ]

  const toplam = {
    id: 'mt_audit_1',
    kursId: 'kurs_ch1',
    darsRaqam: 5,
    nomi: '5-dars masalalari',
    tavsif: 'Stexiometriya',
    pdfUrl: 'https://public.blob.vercel-storage.com/masala-5.pdf',
    pdfBetlar: 2,
    masalaSoni: 5,
    yashilMin: 4,
    binafshaMax: 1,
    kulrangMax: 0,
    sariqMax: 0,
    qizilMax: 0,
    holat: 'faol',
    majburiy: true,
    usulVaqtKodlari: [{ usulRaqami: 1, nom: 'Mol-massa', startSec: 10, endSec: 90 }],
    uslubYoriqnomasi: '',
  }

  let topSeq = 1
  let natSeq = 1
  let topshiriqlar = new Map() // key: `${toplamId}:${userId}`
  let natijalar = [] // [{ id, topshiriqId, raqam, ... }]

  function topKalit(toplamId, userId) {
    return `${toplamId}:${userId}`
  }

  function topBoyit(row, query = {}) {
    if (!row) return null
    const copy = klon(row)
    const kerakNat = query?.include?.natijalar || query?.select?.natijalar
    if (kerakNat) {
      let mos = natijalar.filter((n) => n.topshiriqId === row.id).map(klon)
      const filterRaqam = kerakNat?.where?.raqam
      if (filterRaqam != null) {
        mos = mos.filter((n) => Number(n.raqam) === Number(filterRaqam))
      }
      mos.sort((a, b) => Number(a.raqam) - Number(b.raqam))
      copy.natijalar = mos
    }
    if (query?.include?.user || query?.select?.user) {
      copy.user = klon(users.get(row.userId) || null)
    }
    if ((query?.include?.toplam || query?.select?.toplam) && row.toplamId === toplam.id) {
      const topClone = klon(toplam)
      topClone.kurs = klon(kurs)
      if (query?.include?.toplam?.include?.masalalar || query?.select?.toplam?.select?.masalalar) {
        topClone.masalalar = klon(savollar)
      }
      copy.toplam = topClone
    }
    if (query?.select && typeof query.select === 'object') {
      const tanlangan = {}
      for (const [k, v] of Object.entries(query.select)) {
        if (v && k in copy) tanlangan[k] = copy[k]
      }
      return tanlangan
    }
    return copy
  }

  function rowMosmi(row, where = {}) {
    if (!row) return false
    if (where.id && row.id !== where.id) return false
    if (where.toplamId && row.toplamId !== where.toplamId) return false
    if (where.userId && row.userId !== where.userId) return false
    if ('tekshiruvBoshlandiAt' in where) {
      const shart = where.tekshiruvBoshlandiAt
      if (shart === null) {
        if (row.tekshiruvBoshlandiAt !== null) return false
      } else if (shart instanceof Date) {
        if (!vaqtTengmi(row.tekshiruvBoshlandiAt, shart)) return false
      } else if (shart && typeof shart === 'object') {
        if ('not' in shart && shart.not === null && row.tekshiruvBoshlandiAt === null) return false
        if (shart.lt && !(row.tekshiruvBoshlandiAt && new Date(row.tekshiruvBoshlandiAt) < new Date(shart.lt))) {
          return false
        }
      }
    }
    if (Array.isArray(where.OR)) {
      return where.OR.some((sub) => rowMosmi(row, sub))
    }
    return true
  }

  const sorovLimit = yaratSorovLimitMock()

  const prismaObj = {
    ...sorovLimit,
    _state: {
      getTopshiriq: (toplamId, userId) => klon(topshiriqlar.get(topKalit(toplamId, userId)) || null),
      setLockVaqt: (toplamId, userId, dateVal) => {
        const row = topshiriqlar.get(topKalit(toplamId, userId))
        if (row) row.tekshiruvBoshlandiAt = dateVal
      },
      setCooldownOrqaga: (toplamId, userId, msOldin = 15_000) => {
        const row = topshiriqlar.get(topKalit(toplamId, userId))
        if (row?.providerMeta) {
          row.providerMeta.tekshirilganVaqt = new Date(Date.now() - msOldin).toISOString()
        }
      },
      setSavolKalit: (raqam, yangiKalit, asosiySon = null) => {
        const s = savollar.find((x) => Number(x.raqam) === Number(raqam))
        if (s) {
          s.togriKalit = yangiKalit
          s.asosiySon = asosiySon
        }
      },
      getNatijalar: (topshiriqId) => natijalar.filter((n) => n.topshiriqId === topshiriqId).map(klon),
    },
    user: {
      findUnique: async ({ where }) => klon(users.get(where.id) || null),
    },
    kurs: {
      findMany: async () => [klon(kurs)],
    },
    kursAzolik: {
      findMany: async ({ where }) =>
        azoliklar.filter((a) => a.userId === where?.userId && a.holat === 'faol').map(klon),
    },
    kursVideo: {
      findMany: async () => [
        { id: 'vid_u1', kursId: 'kurs_ch1', darsRaqam: 5, turRaqami: 1, bolim: 'usul', holat: 'faol', nomi: 'Usul videosi', manbaTuri: 'r2' },
      ],
    },
    auditLog: {
      create: async () => ({ id: 'alog_1' }),
    },
    kursMasalaToplam: {
      findMany: async () => [
        {
          ...klon(toplam),
          kurs: { id: kurs.id, nomi: kurs.nomi },
          _count: { masalalar: savollar.length, topshiriqlar: topshiriqlar.size },
        },
      ],
      findUnique: async ({ where, include, select }) => {
        if (where.id !== toplam.id) return null
        const out = klon(toplam)
        if (include?.masalalar || select?.masalalar) out.masalalar = klon(savollar)
        if (include?._count) out._count = { masalalar: savollar.length }
        return out
      },
    },
    kursMasalaSavol: {
      findUnique: async ({ where }) => {
        const t = where?.toplamId_raqam
        if (!t || t.toplamId !== toplam.id) return null
        return klon(savollar.find((s) => s.raqam === Number(t.raqam)) || null)
      },
    },
    kursMasalaTopshiriq: {
      count: async ({ where } = {}) => {
        let soni = 0
        for (const r of topshiriqlar.values()) {
          if (!where?.holat || r.holat === where.holat) soni += 1
        }
        return soni
      },
      findMany: async (args = {}) => {
        const out = []
        for (const r of topshiriqlar.values()) {
          if (args.where?.holat) {
            if (typeof args.where.holat === 'string' && r.holat !== args.where.holat) continue
            if (Array.isArray(args.where.holat?.in) && !args.where.holat.in.includes(r.holat)) continue
          }
          out.push(topBoyit(r, args))
        }
        return out
      },
      findUnique: async (args) => {
        let row = null
        if (args?.where?.toplamId_userId) {
          const { toplamId: tId, userId: uId } = args.where.toplamId_userId
          row = topshiriqlar.get(topKalit(tId, uId)) || null
        } else if (args?.where?.id) {
          for (const r of topshiriqlar.values()) {
            if (r.id === args.where.id) row = r
          }
        }
        return topBoyit(row, args)
      },
      create: async ({ data }) => {
        const k = topKalit(data.toplamId, data.userId)
        if (topshiriqlar.has(k)) {
          const err = new Error('Unique constraint failed')
          err.code = 'P2002'
          throw err
        }
        const yangi = {
          id: `mtop_${topSeq++}`,
          toplamId: data.toplamId,
          userId: data.userId,
          rasmUrllar: data.rasmUrllar || [],
          yashilSoni: data.yashilSoni ?? 0,
          binafshaSoni: data.binafshaSoni ?? 0,
          kulrangSoni: data.kulrangSoni ?? 0,
          sariqSoni: data.sariqSoni ?? 0,
          qizilSoni: data.qizilSoni ?? 0,
          otdi: Boolean(data.otdi),
          avvalOtdi: Boolean(data.avvalOtdi),
          holat: data.holat || 'kutilmoqda',
          tekshiruvBoshlandiAt: data.tekshiruvBoshlandiAt ?? null,
          providerMeta: data.providerMeta ?? null,
          updatedAt: new Date(),
        }
        topshiriqlar.set(k, yangi)
        return klon(yangi)
      },
      update: async ({ where, data }) => {
        for (const row of topshiriqlar.values()) {
          if (row.id === where.id) {
            Object.assign(row, klon(data), { updatedAt: new Date() })
            return klon(row)
          }
        }
        throw new Error('Topshiriq topilmadi')
      },
      updateMany: async ({ where, data }) => {
        let count = 0
        for (const row of topshiriqlar.values()) {
          if (rowMosmi(row, where)) {
            Object.assign(row, klon(data), { updatedAt: new Date() })
            count += 1
          }
        }
        return { count }
      },
      upsert: async ({ where, create, update }) => {
        const { toplamId: tId, userId: uId } = where.toplamId_userId
        const k = topKalit(tId, uId)
        const mavjud = topshiriqlar.get(k)
        if (mavjud) {
          Object.assign(mavjud, klon(update), { updatedAt: new Date() })
          return klon(mavjud)
        }
        return prismaObj.kursMasalaTopshiriq.create({ data: create })
      },
    },
    kursMasalaNatija: {
      findMany: async ({ where }) => {
        return natijalar
          .filter((n) => {
            if (where?.topshiriqId && n.topshiriqId !== where.topshiriqId) return false
            if (typeof where?.yechimKorildi === 'boolean' && Boolean(n.yechimKorildi) !== where.yechimKorildi) {
              return false
            }
            return true
          })
          .map(klon)
      },
      deleteMany: async ({ where }) => {
        const oldLen = natijalar.length
        natijalar = natijalar.filter((n) => {
          if (where?.topshiriqId && n.topshiriqId !== where.topshiriqId) return true
          if (typeof where?.yechimKorildi === 'boolean' && Boolean(n.yechimKorildi) !== where.yechimKorildi) {
            return true
          }
          return false
        })
        return { count: oldLen - natijalar.length }
      },
      updateMany: async ({ where, data }) => {
        let count = 0
        for (const n of natijalar) {
          if (where?.topshiriqId && n.topshiriqId !== where.topshiriqId) continue
          if (typeof where?.yechimKorildi === 'boolean' && Boolean(n.yechimKorildi) !== where.yechimKorildi) continue
          if (where?.yechimKorilganAt && !n.yechimKorilganAt) continue
          Object.assign(n, klon(data))
          count += 1
        }
        return { count }
      },
      createMany: async ({ data }) => {
        if (txXatoRejim.yoqilgan) {
          throw new Error('DB connection lost during createMany')
        }
        for (const item of data) {
          natijalar.push({ id: `mnat_${natSeq++}`, ...klon(item) })
        }
        return { count: data.length }
      },
      upsert: async ({ where, create, update }) => {
        const { topshiriqId, raqam } = where.topshiriqId_raqam
        const mavjud = natijalar.find((n) => n.topshiriqId === topshiriqId && Number(n.raqam) === Number(raqam))
        if (mavjud) {
          Object.assign(mavjud, klon(update))
          return klon(mavjud)
        }
        const yangi = { id: `mnat_${natSeq++}`, ...klon(create) }
        natijalar.push(yangi)
        return klon(yangi)
      },
    },
    $transaction: async (fnOrArray) => {
      // Atomik snapshot: xato yuz bersa barcha o'zgarishlar bekor bo'ladi
      const snapTop = new Map(Array.from(topshiriqlar.entries(), ([k, v]) => [k, klon(v)]))
      const snapNat = natijalar.map(klon)
      try {
        if (typeof fnOrArray === 'function') return await fnOrArray(prismaObj)
        if (Array.isArray(fnOrArray)) return await Promise.all(fnOrArray)
        return null
      } catch (e) {
        topshiriqlar = snapTop
        natijalar = snapNat
        throw e
      }
    },
  }

  return prismaObj
}

function anthropicJsonJavob(parsedObj, status = 200) {
  return new Response(
    JSON.stringify({
      content: [{ type: 'text', text: JSON.stringify(parsedObj) }],
    }),
    { status, headers: { 'Content-Type': 'application/json' } },
  )
}

function geminiJsonJavob(parsedObj, status = 200) {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(parsedObj) }] } }],
    }),
    { status, headers: { 'Content-Type': 'application/json' } },
  )
}

const TAQIQLANGAN_SIZISH_REGEX =
  /\b(?:claude|haiku|sonnet|opus|anthropic|gemini|deepseek|openai|chatgpt|gpt|llm|provayder|provider|ai|agent|sk-ant-|api_key|typeerror|syntaxerror|r2:\/\/|blob\.test)\b/i

describe('Masala Backend Chuqur Auditi (/api/ilova/kurs/masala)', () => {
  const aslFetch = globalThis.fetch
  const aslAnthropic = process.env.ANTHROPIC_API_KEY
  const aslGemini = process.env.GEMINI_API_KEY
  const aslGemini2 = process.env.GEMINI_API_KEY_2
  const aslDeepseek = process.env.DEEPSEEK_API_KEY
  const aslR2Id = process.env.R2_ACCOUNT_ID

  beforeEach(() => {
    resetMocks()
    process.env.ANTHROPIC_API_KEY = 'test-sandbox-anthropic-key'
    delete process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY_2
    delete process.env.DEEPSEEK_API_KEY
    delete process.env.R2_ACCOUNT_ID
  })

  afterEach(() => {
    globalThis.fetch = aslFetch
    if (aslAnthropic === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = aslAnthropic
    if (aslGemini === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = aslGemini
    if (aslGemini2 === undefined) delete process.env.GEMINI_API_KEY_2
    else process.env.GEMINI_API_KEY_2 = aslGemini2
    if (aslDeepseek === undefined) delete process.env.DEEPSEEK_API_KEY
    else process.env.DEEPSEEK_API_KEY = aslDeepseek
    if (aslR2Id === undefined) delete process.env.R2_ACCOUNT_ID
    else process.env.R2_ACCOUNT_ID = aslR2Id
  })

  test('Kalit versiyasi birlik, asosiy son, shart va aniqlikdagi farqni ko‘radi', () => {
    const m = { raqam: 1, togriKalit: '8', asosiySon: 8, birlik: 'g', ruxsatXatoFoiz: 2 }
    const hash = savollarKalitXeshi([m])
    assert.equal(kalitMos(hash.split('.')[0], hash), true)
    assert.equal(kalitMos(hash, savollarKalitXeshi([{ ...m, namunaMasalasi: 'yangi' }])), true)
    for (const t of [{ birlik: 'kg' }, { asosiySon: 9 }, { ruxsatXatoFoiz: 0 }, { shartMatn: 'element' }]) {
      assert.equal(kalitMos(hash, savollarKalitXeshi([{ ...m, ...t }])), false)
    }
  })

  test('Buzilgan javobda zaxira, qisman o‘qilganda bet raqami va qabul belgisi', async () => {
    const db = yaratMasalaBazaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    process.env.GEMINI_API_KEY = 'test-sandbox'
    const yaxshi = { rasmSifati: 'yaroqli', masalalar: [
      { yozilganRaqam: 1, mosRaqam: 1, hisobKalit: '8 g', yakuniyKalit: '8 g', yechimBor: true, yechimQadamlari: 'm = 0.2 * 40 = 8 g', mantiqTogri: true },
    ] }
    globalThis.fetch = async url => String(url).includes('anthropic')
      ? anthropicJsonJavob({ masalalar: [null] }) : geminiJsonJavob(yaxshi)
    const natija = await daftarRasmlariniTekshir({
      rasmlar: [{ buffer: Buffer.from(await pngFaylYasa(4096, 440).arrayBuffer()), mimeType: 'image/png' }],
      savollar: [{ raqam: 1, togriKalit: '8 g', asosiySon: 8, birlik: 'g' }],
    })
    assert.equal(natija.providerMeta.visionProvayder, 'gemini')
    // Keyingi holat faqat bitta xizmatdagi xira betni sinaydi.
    delete process.env.GEMINI_API_KEY
    let i = 0
    globalThis.fetch = async () => anthropicJsonJavob(i++ === 0 ? yaxshi : { rasmSifati: 'xira', masalalar: [] })
    const id = 'abc12345-1234-1234-1234-123456789abc'
    const res = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 441), pngFaylYasa(4096, 442)], { 'x-daftar-id': id }))
    const javob = await res.json()
    assert.equal(res.status, 200)
    assert.deepEqual(javob.topshiriq.qaytaBetlar, [2])
    const hol = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const d = await hol.json()
    assert.equal(d.topshiriq.sorovId, id)
    assert.equal(d.topshiriq.band, false)
    assert.deepEqual(d.topshiriq.qaytaBetlar, [2])
  })

  test('Ikki xizmat zid o‘qisa avvalgi baho va urinish saqlanadi, matn faqat admin uchun qoladi', async () => {
    const db = yaratMasalaBazaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const nusxa = son => ({rasmSifati:'yaroqli',masalalar:[{
      yozilganRaqam:1,yozuv:'m = 2 * 3 = '+son+' g',hisobKalit:son+' g',yechimBor:true,mantiqTogri:true
    }]})
    globalThis.fetch=async url=>String(url).includes('anthropic') ? anthropicJsonJavob(nusxa(6)) : geminiJsonJavob(nusxa(7))
    const yukla = id=>masalaRoute.POST(multipartSorov('mt_audit_1',[pngFaylYasa(4096,id)]))
    const old = await (await yukla(445)).json()
    assert.equal(old.success,true)
    const top=()=>db._state.getTopshiriq('mt_audit_1','u_talaba1')
    const urinish=top().providerMeta.urinishlar[1]
    assert.equal(urinish,1)
    db._state.setCooldownOrqaga('mt_audit_1','u_talaba1')
    process.env.GEMINI_API_KEY='mock'
    const j=await (await yukla(446)).json()
    assert.equal(j.navbatda,true)
    assert.equal(top().holat,'tekshirilmoqda')
    assert.equal(top().providerMeta.urinishlar[1],urinish)
    assert.deepEqual(top().providerMeta.noaniqRaqamlar,[1])
    assert.ok(top().providerMeta.farqlar[1].gemini.includes('7 g'))
    assert.ok(!JSON.stringify(j).includes('7 g'))
    assert.equal(j.natijalar[0].rang,old.natijalar[0].rang)
    assert.equal(j.topshiriq.ustozKorigi,true)
    mockState.session = { user: { id:'u_admin',role:'superadmin' } }
    const url='https://www.jdakimyo.uz/api/admin/ilova-kurs/masala'
    const detal=await (await adminMasalaRoute.GET(sorovYasa(url+'?topshiriqId='+top().id))).json()
    assert.equal(detal.topshiriq.farqlar[1].claude,'m = 2 * 3 = 6 g')
    const yubor=body=>adminMasalaRoute.POST(sorovYasa(url,{
      method:'POST', headers:{'content-type':'application/json', origin:'https://www.jdakimyo.uz',host:'www.jdakimyo.uz'},
      body:{topshiriqId:top().id,...body},
    }))
    assert.equal((await yubor({amal:'topshiriq_qayta_tekshir',provayder:'gemini'})).status,409)
    const baholar=Array.from({length:5},(_,i)=>({raqam:i+1,rang:i===0?MASALA_RANG.SARIQ:MASALA_RANG.QIZIL}))
    assert.equal((await yubor({amal:'topshiriq_qolda_bahola',baholar})).status,400)
    assert.equal(top().holat,'tekshirilmoqda')
    baholar[0].korildi=true
    assert.equal((await yubor({amal:'topshiriq_qolda_bahola',baholar})).status,200)
    assert.equal(top().holat,'tekshirildi')
    assert.deepEqual(top().providerMeta.farqlar,{})

  })

  test('1-bo‘lim: Multipart POST (1 ta, 6 ta, >6 ta, takroriy, buzilgan, kichik va >4 MB -> 413) validatsiyasi', async () => {
    const db = yaratMasalaBazaMock()
    mockState.prisma = db

    // 1.1 Sessiyasiz GET va POST -> 401
    const unauthGet = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const unauthPost = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(2048, 1)]))
    assert.equal(unauthGet.status, 401)
    assert.equal(unauthPost.status, 401)

    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    let visionChaqiruvSoni = 0
    globalThis.fetch = async (url) => {
      if (String(url).includes('api.anthropic.com')) {
        visionChaqiruvSoni += 1
        return anthropicJsonJavob({
          rasmSifati: 'yaroqli',
          radSababi: null,
          masalalar: [
            {
              yozilganRaqam: 1,
              mosRaqam: 1,
              hisobKalit: '8 g',
              yakuniyKalit: '8 g',
              yechimBor: true,
              yechimQadamlari: 'm = n * M = 0.2 * 40 = 8 g',
              mantiqTogri: true,
              maydaXato: null,
            },
          ],
        })
      }
      throw new Error(`Kutilmagan tashqi fetch: ${url}`)
    }

    // 1.2 Buzilgan multipart so'rov -> 500 emas, 400!
    const buzilganMp = await masalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'multipart/form-data; boundary=broken' },
        buzilganMultipart: true,
      }),
    )
    assert.equal(buzilganMp.status, 400)

    // 1.3 < 1 KB kichik fayl -> 400
    const kichikRes = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(400, 2)]))
    assert.equal(kichikRes.status, 400)

    // 1.4 Soxta kengaytmali / sehrli bayti buzilgan fayl -> 400
    const buzilganBaytFayl = new File([Buffer.alloc(4096, 0x41)], 'soxta.jpg', { type: 'image/jpeg' })
    const buzilganRes = await masalaRoute.POST(multipartSorov('mt_audit_1', [buzilganBaytFayl]))
    assert.equal(buzilganRes.status, 400)

    // 1.5 7 ta rasm (> 6 limit) -> 400
    const yettiRasm = Array.from({ length: 7 }, (_, i) => pngFaylYasa(2048, i + 10))
    const yettiRes = await masalaRoute.POST(multipartSorov('mt_audit_1', yettiRasm))
    assert.equal(yettiRes.status, 400)

    // 1.6 Limitdan katta bitta rasm (4.2 MB > 4 MB) -> 413
    const kattaBitta = jpegFaylYasa(Math.floor(4.2 * 1024 * 1024), 77)
    const kattaBittaRes = await masalaRoute.POST(multipartSorov('mt_audit_1', [kattaBitta]))
    assert.equal(kattaBittaRes.status, 413)

    // 1.7 6 ta rasmning jami hajmi > 4 MB (6 x 720 KB = 4.32 MB > 4 MB) -> 413
    const oltiKatta = Array.from({ length: 6 }, (_, i) => jpegFaylYasa(720 * 1024, 100 + i))
    const oltiKattaRes = await masalaRoute.POST(multipartSorov('mt_audit_1', oltiKatta))
    assert.equal(oltiKattaRes.status, 413)

    // 1.8 Content-Length sarlavhasi > 4.4 MB -> formData o'qimasdan darhol 413
    const clKattaRes = await masalaRoute.POST(
      multipartSorov('mt_audit_1', [pngFaylYasa(2048, 88)], { 'content-length': String(5 * 1024 * 1024) }),
    )
    assert.equal(clKattaRes.status, 413)
    assert.equal(visionChaqiruvSoni, 0, 'Xato fayllarda tekshiruvchi xizmat aslo chaqirilmasligi shart')

    // 1.9 Bitta yaroqli rasm + bir partiya ichida aynan o'sha rasm dublikati -> 200 va ogohlantirish
    const bet1 = pngFaylYasa(4096, 201)
    const bet1Dublikat = pngFaylYasa(4096, 201)
    const bittaRes = await masalaRoute.POST(multipartSorov('mt_audit_1', [bet1, bet1Dublikat]))
    assert.equal(bittaRes.status, 200)
    const bittaJson = await bittaRes.json()
    assert.equal(bittaJson.success, true)
    assert.equal(visionChaqiruvSoni, 1, 'Ichki dublikat rasm qayta tekshirilmasligi kerak')
    assert.ok(bittaJson.ogohlantirishlar.some((x) => x.includes('bir xil rasm')))

    // 1.10 Avval tekshirilgan aynan o'sha rasmni qayta yuborish -> 409 (0 vision chaqiruv!)
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba1')
    const takrorRes = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 201)]))
    assert.equal(takrorRes.status, 409)
    assert.equal(visionChaqiruvSoni, 1, 'Avval tekshirilgan rasm xarajatsiz 409 bilan rad etilishi kerak')

    // 1.11 6 ta turli yaroqli rasm (6 x 300 KB = 1.8 MB < 4 MB) -> 200
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba1')
    const oltiYaroqli = Array.from({ length: 6 }, (_, i) => jpegFaylYasa(300 * 1024, 300 + i))
    const oltiRes = await masalaRoute.POST(multipartSorov('mt_audit_1', oltiYaroqli))
    assert.equal(oltiRes.status, 200)
    assert.equal(visionChaqiruvSoni, 1 + 6, '6 ta sahifaning har biri parallel 1 martadan o‘qilishi kerak')
  })

  test('2-bo‘lim: Parallel so‘rovlar (200 vs 409) va eskirgan qulfning finally/tx bloki yangi qulfni buzmasligi (CAS)', async () => {
    const db = yaratMasalaBazaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    // 2.1 Ikki parallel so'rov: faqat bittasi tekshiruvga kiradi, ikkinchisi 409 oladi va tezlik limitini kuydirmaydi
    let visionSoni = 0
    globalThis.fetch = async () => {
      visionSoni += 1
      await new Promise((r) => setTimeout(r, 35))
      return anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          {
            yozilganRaqam: 1,
            mosRaqam: 1,
            hisobKalit: '8 g',
            yakuniyKalit: '8 g',
            yechimBor: true,
            yechimQadamlari: 'm = 0.2 * 40 = 8 g',
            mantiqTogri: true,
          },
        ],
      })
    }

    const [p1, p2] = await Promise.all([
      masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 401)])),
      masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 402)])),
    ])
    const statuslar = [p1.status, p2.status].sort((a, b) => a - b)
    assert.deepEqual(statuslar, [200, 409])
    assert.equal(visionSoni, 1, 'Parallel ikkinchi so‘rov provayderni chaqirmasligi shart')

    // 2.2 Eskirgan qulf poygasi: Eski So'rov A kechikib bitsa, Yangi So'rov B qulfini bo'shatmaydi va natijasini ustidan yozmaydi!
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba1')

    let ochSorovA
    let ochSorovB
    let qaysiChaqiruv = 0
    globalThis.fetch = async () => {
      qaysiChaqiruv += 1
      const navbat = qaysiChaqiruv
      if (navbat === 1) {
        return await new Promise((resolve) => {
          ochSorovA = () =>
            resolve(
              anthropicJsonJavob({
                rasmSifati: 'yaroqli',
                masalalar: [
                  {
                    yozilganRaqam: 2,
                    mosRaqam: 2,
                    hisobKalit: '999 L',
                    yakuniyKalit: '999 L',
                    yechimBor: true,
                    yechimQadamlari: 'V = 999 L (eski A so‘rov xato javobi)',
                    mantiqTogri: false,
                  },
                ],
              }),
            )
        })
      }
      return await new Promise((resolve) => {
        ochSorovB = () =>
          resolve(
            anthropicJsonJavob({
              rasmSifati: 'yaroqli',
              masalalar: [
                {
                  yozilganRaqam: 2,
                  mosRaqam: 2,
                  hisobKalit: '11.2 L',
                  yakuniyKalit: '11.2 L',
                  yechimBor: true,
                  yechimQadamlari: 'V = 0.5 * 22.4 = 11.2 L',
                  mantiqTogri: true,
                },
              ],
            }),
          )
      })
    }

    // So'rov A boshlanadi va qulf oladi
    const vaadaA = masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 501)]))
    while (!ochSorovA) await new Promise((r) => setTimeout(r, 5))

    // Qulf >65 soniya eskirganini simulyatsiya qilamiz
    const eskirganVaqt = new Date(Date.now() - 70_000)
    db._state.setLockVaqt('mt_audit_1', 'u_talaba1', eskirganVaqt)

    // So'rov B keladi va eskirgan qulfni o'zining yangi vaqti (hozirLock_B) bilan qonuniy egallaydi
    const vaadaB = masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 502)]))
    while (!ochSorovB) await new Promise((r) => setTimeout(r, 5))

    const lockB = db._state.getTopshiriq('mt_audit_1', 'u_talaba1').tekshiruvBoshlandiAt
    assert.ok(lockB && new Date(lockB).getTime() > eskirganVaqt.getTime(), 'So‘rov B yangi qulf olgan bo‘lishi shart')

    // Endi ESKI So'rov A kechikib yakunlanadi!
    ochSorovA()
    const javobA = await vaadaA
    assert.equal(javobA.status, 409, 'Qulfini yo‘qotgan eski So‘rov A bazaga yozmasdan 409 qaytarishi shart')

    // KRITIK TEKSHIRUV: So'rov A ning finally bloki So'rov B qulfini bo'shatib yubormagan bo'lishi shart!
    const lockHozir = db._state.getTopshiriq('mt_audit_1', 'u_talaba1').tekshiruvBoshlandiAt
    assert.ok(vaqtTengmi(lockHozir, lockB), 'Eski So‘rov A finally bloki yangi So‘rov B qulfini o‘chirib yubormasligi shart!')

    // Shu lahzada kelgan 3-so'rov C darhol 409 olishi shart (qulf hali B da!)
    const javobC = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 503)]))
    assert.equal(javobC.status, 409)

    // Endi So'rov B yakunlanadi -> 200, natijasi to'liq yoziladi va qulf bo'shaydi
    ochSorovB()
    const javobB = await vaadaB
    assert.equal(javobB.status, 200)
    const jsonB = await javobB.json()
    assert.equal(jsonB.topshiriq.yashilSoni, 2, '1-masala va B yuborgan 2-masala yashil bo‘lishi kerak')
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').tekshiruvBoshlandiAt, null)
  })

  test('3-bo‘lim: 422, 503, saqlash va DB uzilishida avvalgi natija saqlanishi + AI/model/provayder sirlari sizmasligi', async () => {
    const txXatoRejim = { yoqilgan: false }
    const db = yaratMasalaBazaMock({ txXatoRejim })
    mockState.prisma = db
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    // Avval dastlabki muvaffaqiyatli natijani yozamiz (zaharlangan maydaXato bilan: u tozalanishi shart!)
    globalThis.fetch = async () =>
      anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          {
            yozilganRaqam: 1,
            mosRaqam: 1,
            hisobKalit: '8 g',
            yakuniyKalit: '8 g',
            yechimBor: true,
            yechimQadamlari: 'm = 0.2 * 40 = 8 g',
            mantiqTogri: true,
            maydaXato: null,
          },
          {
            yozilganRaqam: 2,
            mosRaqam: 2,
            hisobKalit: '10 L',
            yakuniyKalit: '10 L',
            yechimBor: true,
            yechimQadamlari: 'V = 0.5 * 20 = 10 L',
            mantiqTogri: true,
            maydaXato: 'Claude Haiku AI agent Anthropic API_KEY sk-ant-secret1234567890 xatosi',
          },
        ],
      })

    const ok1 = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 601)]))
    assert.equal(ok1.status, 200)
    const ok1Json = await ok1.json()
    assert.equal(ok1Json.topshiriq.providerMeta, undefined, 'POST javobida providerMeta sizib chiqmasligi shart')
    assert.equal(ok1Json.topshiriq.tekshiruvBoshlandiAt, undefined)
    assert.equal(TAQIQLANGAN_SIZISH_REGEX.test(JSON.stringify(ok1Json)), false, 'POST JSON da model/AI/kalit nomi bo‘lmasligi shart')
    assert.equal(/[\u0400-\u04FF]/.test(JSON.stringify(ok1Json)), false, 'POST JSON o‘zbek lotin yozuvida bo‘lishi shart')

    // 3.1 Vision 422 (kirill va provayder nomli radSababi bilan) -> toza o'zbek lotin 422, avvalgi natija saqlanadi
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba1')
    globalThis.fetch = async () =>
      anthropicJsonJavob({
        rasmSifati: 'xira',
        radSababi: '\u041e\u0448\u0438\u0431\u043a\u0430 Gemini Google AI model: \u0444\u043e\u0442\u043e \u0440\u0430\u0437\u043c\u044b\u0442\u043e',
        masalalar: [],
      })
    const r422 = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 602)]))
    assert.equal(r422.status, 422)
    const j422 = await r422.json()
    assert.equal(TAQIQLANGAN_SIZISH_REGEX.test(j422.error), false)
    assert.equal(/[\u0400-\u04FF]/.test(j422.error), false)

    // 3.2 Vision 503 (kutilmagan uzilish) -> 200 navbatga ("tekshirilmoqda") saqlanadi, avvalgi natija buzilmaydi!
    globalThis.fetch = async () => new Response('Service Unavailable', { status: 503 })
    mockState.blobFail = true
    const r503 = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 603)]))
    mockState.blobFail = false
    assert.equal(r503.status, 200)
    const j503 = await r503.json()
    assert.equal(j503.success, true)
    assert.equal(j503.navbatda, true)
    assert.equal(j503.topshiriq.holat, 'tekshirilmoqda')
    assert.equal(j503.topshiriq.yashilSoni, 1, 'Avvalgi baholangan 1 ta yashil natija yo‘qolmasligi shart')
    assert.equal(j503.topshiriq.kulrangSoni, 1)
    assert.equal(TAQIQLANGAN_SIZISH_REGEX.test(JSON.stringify(j503)), false)
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').tekshiruvBoshlandiAt, null)
    assert.ok(
      String(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').providerMeta?.navbatSababi || '').includes('503'),
      'Admin uchun texnik sabab providerMeta ichida saqlanishi kerak',
    )

    // 3.3 Bulutli fayl ombori (Vercel Blob) uzilganda ham inline zaxira bilan 200 ishlaydi, o'quvchi natijasi saqlanadi!
    mockState.blobFail = 'Vercel Blob token invalid sk-1234567890abcdef'
    globalThis.fetch = async () =>
      anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          {
            yozilganRaqam: 3,
            mosRaqam: 3,
            hisobKalit: 'Fe3O4',
            yakuniyKalit: 'Fe3O4',
            yechimBor: true,
            yechimQadamlari: 'Fe:O = 3:4 -> Fe3O4',
            mantiqTogri: true,
          },
        ],
      })
    const rBlob = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 604)]))
    assert.equal(rBlob.status, 200)
    const jBlob = await rBlob.json()
    assert.equal(jBlob.topshiriq.holat, 'tekshirildi')
    assert.equal(jBlob.topshiriq.yashilSoni, 2)
    assert.equal(TAQIQLANGAN_SIZISH_REGEX.test(JSON.stringify(jBlob)), false)
    mockState.blobFail = false

    // 3.4 Ikkinchi o'quvchida ketma-ket: 200 -> DB uzilishi (500, atomik rollback) -> AYNAN O'SHA RASM bilan qayta urinish 200!
    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const u2Dastlab = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 610)]))
    assert.equal(u2Dastlab.status, 200)
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba2')

    const qaytaUrinishRasmi = pngFaylYasa(4096, 611)
    txXatoRejim.yoqilgan = true
    const rDb = await masalaRoute.POST(multipartSorov('mt_audit_1', [qaytaUrinishRasmi]))
    assert.equal(rDb.status, 500)
    const jDb = await rDb.json()
    assert.equal(TAQIQLANGAN_SIZISH_REGEX.test(jDb.error), false)
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba2').tekshiruvBoshlandiAt, null)

    // Avvalgi natija (3-masala YASHIL) buzilmaganini GET orqali tasdiqlaymiz
    const getCheck = await masalaRoute.GET(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'),
    )
    const getJson = await getCheck.json()
    assert.equal(getJson.topshiriq.holat, 'tekshirildi')
    assert.equal(getJson.topshiriq.yashilSoni, 1)

    // DB tiklangach aynan o'sha tanlangan rasm (xesh saqlanib qolmagani va qulf bo'shagani uchun) qayta yuborilganda 200!
    txXatoRejim.yoqilgan = false
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba2')
    const qaytaOk = await masalaRoute.POST(multipartSorov('mt_audit_1', [qaytaUrinishRasmi]))
    assert.equal(qaytaOk.status, 200)

    // Kimyoviy Si (Kremniy) va reagent so'zlari filtrda xato kesilib ketmasligini ham isbotlaymiz
    assert.equal(
      foydalanuvchiMatniniTozala('Si + O2 -> SiO2 reaksiyasida reagent mol nisbati tekshirilsin.', 'zaxira'),
      'Si + O2 -> SiO2 reaksiyasida reagent mol nisbati tekshirilsin.',
    )
  })

  test('4-bo‘lim: POST -> GET besh rang mosligi, ko‘p betli birlashtirish, yechim_och, qayta_yechish va IDOR/PDF stream himoyasi', async () => {
    const db = yaratMasalaBazaMock()
    mockState.prisma = db
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    const logs = []
    db.profilLog = {
      create: async ({data}) => logs.push(data),
      createMany: async ({data}) => logs.push(...data),
      upsert: async ({create}) => {
        const old = logs.find(x=>x.id===create.id)
        if (old) return old
        logs.push(create)
        return create
      },
      findFirst: async ({where}) => logs.find(x=>x.id===where.id && x.holat===where.holat),
      updateMany: async ({where,data}) => {
        const row=logs.find(x=>x.id===where.id && x.holat===where.holat)
        if (row) Object.assign(row,data)
        return {count:row?1:0}
      },
      findMany: async ({where}) => logs.filter(x=>x.userId===where.userId && (!where.holat || x.holat===where.holat)),
      count: async ({where}) => logs.filter(x=>x.holat===where.holat && x.userId===where.userId).length,
    }
    const ranglarniSana = (masalalar) => ({
      yashilSoni: masalalar.filter((m) => m.rang === MASALA_RANG.YASHIL).length,
      binafshaSoni: masalalar.filter((m) => m.rang === MASALA_RANG.BINAFSHA).length,
      kulrangSoni: masalalar.filter((m) => m.rang === MASALA_RANG.KULRANG).length,
      sariqSoni: masalalar.filter((m) => m.rang === MASALA_RANG.SARIQ).length,
      qizilSoni: masalalar.filter((m) => m.rang === MASALA_RANG.QIZIL).length,
    })

    // 4.1 1-bet POST: #1 YASHIL, #2 KULRANG, #3 SARIQ (#4 va #5 yo'q -> QIZIL)
    globalThis.fetch = async () =>
      anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          {
            yozilganRaqam: 1,
            mosRaqam: 1,
            hisobKalit: '8 g',
            yakuniyKalit: '8 g',
            yechimBor: true,
            yechimQadamlari: 'm = 0.2 * 40 = 8 g',
            mantiqTogri: true,
          },
          {
            yozilganRaqam: 2,
            mosRaqam: 2,
            hisobKalit: '10.2 L',
            yakuniyKalit: '10.2 L',
            yechimBor: true,
            yechimQadamlari: 'V = 0.5 * 22.4 = 10.2 L',
            mantiqTogri: true,
            maydaXato: 'Ko‘paytirishda arifmetik xato ketgan.',
          },
          {
            yozilganRaqam: 3,
            mosRaqam: 3,
            hisobKalit: 'FeO',
            yakuniyKalit: 'FeO',
            yechimBor: true,
            yechimQadamlari: 'm = V / M -> FeO',
            mantiqTogri: false,
          },
        ],
      })

    const post1 = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 701)]))
    assert.equal(post1.status, 200)
    const p1Json = await post1.json()
    assert.equal(p1Json.topshiriq.holat, 'tekshirildi')
    assert.equal(p1Json.topshiriq.otdi, false)

    const get1 = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const g1Json = await get1.json()
    const qadam = body => masalaRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala',{
      method:'POST', headers:{'content-type':'application/json'}, body:{toplamId:'mt_audit_1',...body},
    }))
    assert.equal(logs[0].meta.baholar.length,5)
    assert.equal((await qadam({amal:'qadamlar',qatorlar:[{tur:'yordam',n:2}],userId:'u_talaba2'})).status,200)
    assert.equal(logs.at(-1).userId,'u_talaba1')
    assert.equal((await qadam({amal:'qadamlar',qatorlar:[{tur:'masala_natija'}]})).status,400)
    const e = {amal:'etiroz',topshiriqId:g1Json.topshiriq.id,sorovId:g1Json.topshiriq.sorovId,
      raqam:2,rang:MASALA_RANG.KULRANG,sabab:0}
    assert.equal((await qadam({...e,topshiriqId:'boshqa'})).status,409)
    assert.equal((await qadam(e)).status,200)
    assert.equal((await qadam(e)).status,200)
    assert.equal(logs.filter(x=>x.amal==='masala_etiroz').length,1)
    const list = () => adminMasalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala?jurnal=1&ishtirokchi=u_talaba1&tur=ochiq'))
    assert.equal((await list()).status,403)
    mockState.session = { user: { id:'u_admin',role:'superadmin' } }
    const etirozlar = await (await list()).json()
    assert.equal(etirozlar.soni,1)
    const yop = await adminMasalaRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala',{
      method:'POST',headers:{'content-type':'application/json',origin:'https://www.jdakimyo.uz',host:'www.jdakimyo.uz'},
      body:{amal:'etiroz_yop',id:etirozlar.rows[0].id},
    }))
    assert.equal(yop.status,200)
    assert.equal((await (await list()).json()).soni,0)
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    assert.equal((await (await qadam(e)).json()).holat,'korildi')
    const tek = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    assert.equal((await tek.json()).masalalar.find(x=>x.raqam===2).etirozHolati,'korildi')
    assert.deepEqual(ranglarniSana(g1Json.masalalar), {
      yashilSoni: 1,
      binafshaSoni: 0,
      kulrangSoni: 1,
      sariqSoni: 1,
      qizilSoni: 2,
    })
    assert.deepEqual(ranglarniSana(g1Json.masalalar), {
      yashilSoni: g1Json.topshiriq.yashilSoni,
      binafshaSoni: g1Json.topshiriq.binafshaSoni,
      kulrangSoni: g1Json.topshiriq.kulrangSoni,
      sariqSoni: g1Json.topshiriq.sariqSoni,
      qizilSoni: g1Json.topshiriq.qizilSoni,
    })
    // Etalon yechim hali ochilmagan bo'lishi shart
    assert.ok(g1Json.masalalar.every((m) => m.daftarYechimMatn === null && m.daftarYechimRasmUrl === null))

    // 4.2 2-bet POST: #2 da bo'sh qoralama (QIZIL transkript avvalgi KULRANG ni o'chirmasligi shart!),
    // #3 YASHIL ga tuzatildi, #4 YASHIL, #5 faqat kalit (BINAFSHA)
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba1')
    globalThis.fetch = async () =>
      anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          { yozilganRaqam: 2, mosRaqam: 2, hisobKalit: '', yakuniyKalit: '', yechimBor: false, yechimQadamlari: '' },
          {
            yozilganRaqam: 3,
            mosRaqam: 3,
            hisobKalit: 'Fe3O4',
            yakuniyKalit: 'Fe3O4',
            yechimBor: true,
            yechimQadamlari: 'n(Fe):n(O) = 3:4 -> Fe3O4',
            mantiqTogri: true,
          },
          {
            yozilganRaqam: 4,
            mosRaqam: 4,
            hisobKalit: '44 g',
            yakuniyKalit: '44 g',
            yechimBor: true,
            yechimQadamlari: 'm = 1 * 44 = 44 g',
            mantiqTogri: true,
          },
          {
            yozilganRaqam: 5,
            mosRaqam: 5,
            hisobKalit: '[Ne] 3s2 3p4',
            yakuniyKalit: '[Ne] 3s2 3p4',
            yechimBor: false,
            yechimQadamlari: '',
            mantiqTogri: false,
          },
        ],
      })

    const post2 = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 702)]))
    assert.equal(post2.status, 200)
    const get2 = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const g2Json = await get2.json()
    assert.equal(g2Json.masalalar.find((m) => m.raqam === 1).rang, MASALA_RANG.YASHIL, '1-betdagi #1 YASHIL saqlanishi shart')
    assert.equal(g2Json.masalalar.find((m) => m.raqam === 2).rang, MASALA_RANG.KULRANG, '1-betdagi #2 KULRANG QIZIL ga tushib ketmasligi shart')
    assert.equal(g2Json.masalalar.find((m) => m.raqam === 3).rang, MASALA_RANG.YASHIL)
    assert.equal(g2Json.masalalar.find((m) => m.raqam === 4).rang, MASALA_RANG.YASHIL)
    assert.equal(g2Json.masalalar.find((m) => m.raqam === 5).rang, MASALA_RANG.BINAFSHA)

    // 4.3 3-bet POST: #2 ham YASHIL qilib tuzatildi -> 4 YASHIL, 1 BINAFSHA -> otdi: true!
    db._state.setCooldownOrqaga('mt_audit_1', 'u_talaba1')
    globalThis.fetch = async () =>
      anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          {
            yozilganRaqam: 2,
            mosRaqam: 2,
            hisobKalit: '11.2 L',
            yakuniyKalit: '11.2 L',
            yechimBor: true,
            yechimQadamlari: 'V = 0.5 * 22.4 = 11.2 L',
            mantiqTogri: true,
          },
        ],
      })
    const post3 = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 703)]))
    assert.equal(post3.status, 200)
    const p3Json = await post3.json()
    assert.equal(p3Json.topshiriq.otdi, true)

    // Qayta kirganda (GET) POST natijasi bilan 100% bir xil
    const get3 = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const g3Json = await get3.json()
    assert.equal(g3Json.topshiriq.otdi, true)
    assert.equal(g3Json.masalalar.find(m => m.raqam === 2).urinishSoni, 2, 'Bo‘sh yozuv urinish emas')
    assert.equal(g3Json.masalalar.find(m => m.raqam === 3).urinishSoni, 2)
    assert.equal(g3Json.masalalar.find(m => m.raqam === 4).urinishSoni, 1)
    assert.equal(g3Json.topshiriq.yashilSoni, 4)
    assert.equal(g3Json.topshiriq.binafshaSoni, 1)
    assert.deepEqual(ranglarniSana(g3Json.masalalar), {
      yashilSoni: g3Json.topshiriq.yashilSoni,
      binafshaSoni: g3Json.topshiriq.binafshaSoni,
      kulrangSoni: g3Json.topshiriq.kulrangSoni,
      sariqSoni: g3Json.topshiriq.sariqSoni,
      qizilSoni: g3Json.topshiriq.qizilSoni,
    })

    // Mustaqil bajarilgach yechimni ko‘rish bahoni o‘zgartirmaydi.
    const oldin = db._state.getTopshiriq('mt_audit_1', 'u_talaba1').yashilSoni
    const aslYoz = db.kursMasalaNatija.upsert
    db.kursMasalaNatija.upsert = async () => { throw new Error('sinov') }
    const uzildi = await masalaRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: { amal: 'yechim_och', toplamId: 'mt_audit_1', raqam: 4 },
    }))
    db.kursMasalaNatija.upsert = aslYoz
    assert.equal(uzildi.status, 500)
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').yashilSoni, oldin)
    const yechimOchRes = await masalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'yechim_och', toplamId: 'mt_audit_1', raqam: 4 },
      }),
    )
    assert.equal(yechimOchRes.status, 200)
    const yechimOchJson = await yechimOchRes.json()
    assert.equal(yechimOchJson.daftarYechimMatn, 'm = 1 * 44 = 44 g')

    const get4 = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const g4Json = await get4.json()
    const m4 = g4Json.masalalar.find((m) => m.raqam === 4)
    assert.equal(m4.yechimKorildi, true)
    assert.equal(m4.rang, MASALA_RANG.YASHIL)
    assert.equal(g4Json.topshiriq.yashilSoni, 4)
    assert.equal(g4Json.topshiriq.binafshaSoni, 1)
    assert.equal(g4Json.topshiriq.otdi, true)
    const erta = await masalaRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: { amal: 'yechim_och', toplamId: 'mt_audit_1', raqam: g4Json.masalalar.find(m => m.rang === MASALA_RANG.BINAFSHA).raqam },
    }))
    assert.equal(erta.status, 403)
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').avvalOtdi, true, 'avvalOtdi bayrog‘i saqlanib qoladi')

    // 4.5 Boshqa foydalanuvchi izolatsiyasi (IDOR va ruxsatlar):
    // User 2 (obunali, lekin o'zi hali topshirmagan) User 1 natijalarini va ochgan yechimini ko'ra olmaydi, yechim_och 403 beradi
    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const u2Get = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const u2Json = await u2Get.json()
    assert.equal(u2Json.topshiriq, null)
    assert.equal(u2Json.masalalar.find((m) => m.raqam === 4).daftarYechimMatn, null)

    const u2Yechim = await masalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'yechim_och', toplamId: 'mt_audit_1', raqam: 4 },
      }),
    )
    assert.equal(u2Yechim.status, 403)

    // User 3 (obunasiz): GET, stream=1, yechim_och, qayta_yechish -> barchasi 403
    mockState.session = { user: { id: 'u_obunasiz', role: 'student' } }
    for (const req of [
      () => masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1')),
      () => masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1&stream=1')),
      () =>
        masalaRoute.POST(
          sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: { amal: 'yechim_och', toplamId: 'mt_audit_1', raqam: 1 },
          }),
        ),
      () =>
        masalaRoute.POST(
          sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: { amal: 'qayta_yechish', toplamId: 'mt_audit_1' },
          }),
        ),
    ]) {
      const r = await req()
      assert.equal(r.status, 403)
    }

    // User 4 (3 kunlik sinov: faqat 1..3-dars ochiq, 5-dars yopiq) -> stream=1 va qayta_yechish 403
    mockState.session = { user: { id: 'u_sinov', role: 'student' } }
    const sinovStream = await masalaRoute.GET(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1&stream=1'),
    )
    assert.equal(sinovStream.status, 403)

    // User 1 uchun PDF stream (200 va Range 206) hamda qayta_yechish
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const pdfBaytlar = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n')
    globalThis.fetch = async () =>
      new Response(pdfBaytlar, { status: 200, headers: { 'Content-Type': 'application/pdf' } })

    const pdf200 = await masalaRoute.GET(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1&stream=1'),
    )
    assert.equal(pdf200.status, 200)
    assert.equal(pdf200.headers.get('content-type'), 'application/pdf')

    const pdf206 = await masalaRoute.GET(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1&stream=1', {
        headers: { range: 'bytes=0-7' },
      }),
    )
    assert.equal(pdf206.status, 206)
    assert.equal(Buffer.from(await pdf206.arrayBuffer()).toString('ascii'), '%PDF-1.7')

    // 4.6 qayta_yechish: joriy natijalar tozalanadi, lekin yechimKorildi va avvalOtdi saqlanadi
    const qaytaRes = await masalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'qayta_yechish', toplamId: 'mt_audit_1' },
      }),
    )
    assert.equal(qaytaRes.status, 200)

    const get5 = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const g5Json = await get5.json()
    assert.equal(g5Json.topshiriq.holat, 'kutilmoqda')
    assert.equal(g5Json.topshiriq.otdi, false)
    assert.equal(g5Json.topshiriq.yashilSoni, 0)
    assert.equal(g5Json.topshiriq.qizilSoni, 5)
    assert.equal(g5Json.masalalar.find((m) => m.raqam === 4).yechimKorildi, true, 'yechimKorildi qayta yechishda o‘chib ketmasligi shart')
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').avvalOtdi, true)
  })

  test('5-bo‘lim: Navbatdagi ("tekshirilmoqda") daftarni admin panelda qo‘lda 5 rangda baholash va AI qayta tekshirtirish + LaTeX JSON parser', async () => {
    // 5.1 LaTeX yolg'iz teskari chiziqli (\ce, \frac) JSON xatosiz ajratilishi
    const murakkabLatexMatn =
      '```json\n{"rasmSifati":"yaroqli","masalalar":[{"yozilganRaqam":1,"maydaXato":"Formula \\ce{H2SO4} va $V=\\frac{m}{M}$ tekshirilsin"}]}\n``` Izoh: \\ce{NaOH}'
    const ajratilgan = birinchiJsonObyektniAjrat(murakkabLatexMatn)
    assert.ok(ajratilgan)
    assert.equal(ajratilgan.rasmSifati, 'yaroqli')
    assert.ok(ajratilgan.masalalar[0].maydaXato.includes('\\ce{H2SO4}'))
    assert.ok(ajratilgan.masalalar[0].maydaXato.includes('\\frac{m}{M}'))

    const db = yaratMasalaBazaMock()
    mockState.prisma = db

    // 5.2 Talaba 1 va Talaba 2 Vision vaqtincha ishlamay turganda (429/503) daftar yuklaydi -> ikkalasi ham 200 "tekshirilmoqda" oladi!
    globalThis.fetch = async () => new Response('Rate limit exceeded', { status: 429 })

    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const t1Post = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 801)]))
    assert.equal(t1Post.status, 200)
    const t1Json = await t1Post.json()
    assert.equal(t1Json.navbatda, true)
    assert.equal(t1Json.topshiriq.holat, 'tekshirilmoqda')

    // Talaba 2 yuklashida Blob ham uzilgan bo'lsin -> inline base64 zaxiraga tushadi va keyin qayta tekshiriladi!
    mockState.blobFail = true
    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const t2Post = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 802)]))
    assert.equal(t2Post.status, 200)
    const t2Json = await t2Post.json()
    assert.equal(t2Json.navbatda, true)
    assert.equal(t2Json.topshiriq.holat, 'tekshirilmoqda')
    mockState.blobFail = false

    // 5.3 Moderator navbatni ko'rishi mumkin, lekin o'quvchi email PII yashiriladi
    mockState.session = { user: { id: 'u_mod', role: 'moderator' } }
    const modNavbatRes = await adminMasalaRoute.GET(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala?holatFiltr=tekshirilmoqda'),
    )
    assert.equal(modNavbatRes.status, 200)
    const modNavbatJson = await modNavbatRes.json()
    assert.equal(modNavbatJson.kutilayotganSoni, 2)
    assert.equal(modNavbatJson.navbatTopshiriqlar[0].user.email, null, 'Moderatorga talaba email PII chiqmasligi shart')

    // 5.4 Superadmin Talaba 1 daftarini ochadi va 5 ta masalani QO'LDA baholaydi -> o'tdi!
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const t1Id = t1Json.topshiriq.id
    const detRes = await adminMasalaRoute.GET(
      sorovYasa(`https://www.jdakimyo.uz/api/admin/ilova-kurs/masala?topshiriqId=${t1Id}`),
    )
    assert.equal(detRes.status, 200)
    const detJson = await detRes.json()
    assert.equal(detJson.topshiriq.korishRasmlar.length, 1)
    assert.ok(String(detJson.topshiriq.navbatSababi || '').includes('429'))

    const sinovBaho = (baholar, extra = {}) => adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
        body: { amal: 'topshiriq_qolda_bahola', topshiriqId: t1Id, baholar, ...extra },
      }),
    )
    const bitta = { raqam: 1, rang: MASALA_RANG.YASHIL }
    assert.equal((await sinovBaho([bitta], { korilganVaqt: '2000-01-01T00:00:00Z' })).status, 409)
    assert.equal((await sinovBaho([bitta], { kalitVersiyasi: 'eski' })).status, 409)
    for (const qator of [[bitta], [bitta,bitta], [{...bitta, raqam: 1.5}], [{...bitta, raqam: 77}], [{...bitta, rang:'noma’lum'}]]) {
      assert.equal((await sinovBaho(qator)).status, 400)
      assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').holat, 'tekshirilmoqda')
    }
    const qoldaRes = await adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://www.jdakimyo.uz',
          host: 'www.jdakimyo.uz',
        },
        body: {
          amal: 'topshiriq_qolda_bahola',
          topshiriqId: t1Id,
          baholar: [
            { raqam: 1, rang: MASALA_RANG.YASHIL },
            { raqam: 2, rang: MASALA_RANG.YASHIL },
            { raqam: 3, rang: MASALA_RANG.YASHIL },
            { raqam: 4, rang: MASALA_RANG.YASHIL },
            { raqam: 5, rang: MASALA_RANG.BINAFSHA, maydaXato: 'Reaksiya tenglamasini ham daftarga yozib qo‘ying.' },
          ],
        },
      }),
    )
    assert.equal(qoldaRes.status, 200)
    const qoldaJson = await qoldaRes.json()
    assert.equal(qoldaJson.jami.otdi, true)
    assert.equal(qoldaJson.jami.yashilSoni, 4)

    // Talaba 1 qayta GET qilganda "tekshirildi" va otdi: true xulosasini ko'radi!
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const t1Get = await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    const t1GetJson = await t1Get.json()
    assert.equal(t1GetJson.topshiriq.holat, 'tekshirildi')
    assert.equal(t1GetJson.topshiriq.otdi, true)
    assert.equal(t1GetJson.topshiriq.yashilSoni, 4)
    assert.equal(t1GetJson.topshiriq.binafshaSoni, 1)

    // 5.5 Endi Vision tiklandi -> Admin Talaba 2 daftarini "topshiriq_qayta_tekshir" bilan AI orqali qayta tekshirtiradi!
    globalThis.fetch = async () =>
      anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          { yozilganRaqam: 1, mosRaqam: 1, hisobKalit: '8 g', yakuniyKalit: '8 g', yechimBor: true, yechimQadamlari: 'm = 0.2 * 40 = 8 g', mantiqTogri: true },
          { yozilganRaqam: 2, mosRaqam: 2, hisobKalit: '11.2 L', yakuniyKalit: '11.2 L', yechimBor: true, yechimQadamlari: 'V = 0.5 * 22.4 = 11.2 L', mantiqTogri: true },
          { yozilganRaqam: 3, mosRaqam: 3, hisobKalit: 'Fe3O4', yakuniyKalit: 'Fe3O4', yechimBor: true, yechimQadamlari: 'Fe:O = 3:4 -> Fe3O4', mantiqTogri: true },
          { yozilganRaqam: 4, mosRaqam: 4, hisobKalit: '44 g', yakuniyKalit: '44 g', yechimBor: true, yechimQadamlari: 'm = 1 * 44 = 44 g', mantiqTogri: true },
          { yozilganRaqam: 5, mosRaqam: 5, hisobKalit: '[Ne] 3s2 3p4', yakuniyKalit: '[Ne] 3s2 3p4', yechimBor: true, yechimQadamlari: '16S = 1s2 2s2 2p6 3s2 3p4 -> [Ne] 3s2 3p4', mantiqTogri: true },
        ],
      })

    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const qaytaAiRes = await adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://www.jdakimyo.uz',
          host: 'www.jdakimyo.uz',
        },
        body: {
          amal: 'topshiriq_qayta_tekshir',
          topshiriqId: t2Json.topshiriq.id,
          provayder: 'auto',
        },
      }),
    )
    assert.equal(qaytaAiRes.status, 200)
    const qaytaAiJson = await qaytaAiRes.json()
    assert.equal(qaytaAiJson.jami.yashilSoni, 5)
    assert.equal(qaytaAiJson.jami.otdi, true)

    // Navbat 0 ga tushganini va Talaba 2 xulosasi tayyorligini tekshiramiz
    const oxirgiNavbat = await (
      await adminMasalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala?holatFiltr=tekshirilmoqda'))
    ).json()
    assert.equal(oxirgiNavbat.kutilayotganSoni, 0)

    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const t2GetJson = await (
      await masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    ).json()
    assert.equal(t2GetJson.topshiriq.holat, 'tekshirildi')
    assert.equal(t2GetJson.topshiriq.yashilSoni, 5)
    assert.equal(t2GetJson.topshiriq.otdi, true)
  })

  test('6-bo‘lim: Ikkinchi bosqich chuqur auditi — providerMeta yengilligi, qayta_yechish navbat tozalashi, admin/talaba qulf poygasi (409), qisman bet fallback va kalit tahriri sinxronligi', async () => {
    const db = yaratMasalaBazaMock()
    mockState.prisma = db

    // 6.1 Blob uzilib, Vision 503 bo'lganda ham providerMeta ichiga base64 rasm yozilmasligi (RAM himoyasi)
    mockState.blobFail = true
    globalThis.fetch = async () => new Response('Upstream unavailable', { status: 503 })
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }

    const navbatRes = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 901)]))
    assert.equal(navbatRes.status, 200)
    mockState.blobFail = false

    const saqlanganTop1 = db._state.getTopshiriq('mt_audit_1', 'u_talaba1')
    assert.equal(saqlanganTop1.holat, 'tekshirilmoqda')
    assert.equal(saqlanganTop1.providerMeta.navbatRasmlar, undefined, 'providerMeta ichida base64/URL massiv saqlanmasligi shart')
    assert.equal(saqlanganTop1.providerMeta.navbatRasmSoni, 1)
    const sigmadi = await masalaRoute.POST(multipartSorov('mt_audit_1',
      Array.from({ length: 6 }, (_, i) => pngFaylYasa(4096, 1800 + i))))
    assert.equal(sigmadi.status, 409)
    assert.equal((await sigmadi.json()).kod, 'NAVBAT')
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').providerMeta.navbatRasmSoni, 1)
    assert.equal(db._state.getTopshiriq('mt_audit_1', 'u_talaba1').tekshiruvBoshlandiAt, null)
    assert.equal(saqlanganTop1.providerMeta.rasmSoni, 1)
    assert.equal(saqlanganTop1.rasmUrllar.length, 1)
    assert.ok(saqlanganTop1.rasmUrllar[0].startsWith('data:image/png;base64,'))

    // Admin 50 talik ro'yxati rasmUrllar ustunini bazadan yuklamasdan rasmSoni ni ko'rsatishi shart
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const adminListJson = await (
      await adminMasalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala?holatFiltr=tekshirilmoqda'))
    ).json()
    assert.equal(adminListJson.navbatTopshiriqlar.length, 1)
    assert.equal(adminListJson.navbatTopshiriqlar[0].rasmSoni, 1)
    assert.equal(adminListJson.navbatTopshiriqlar[0].rasmUrllar, undefined)

    assert.equal(adminListJson.navbatTopshiriqlar[0].toplam.masalalar, undefined)
    const navbatOl = n => adminMasalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala?sahifa=' + n))
    const aslNavbat = db.kursMasalaTopshiriq.findMany
    try {
      db.kursMasalaTopshiriq.findMany = async ({skip,take}) => Array.from({length: 71}, (_,i) =>
        ({...saqlanganTop1,id:String(i+1)})).slice(skip,skip+take)
      const a = await (await navbatOl(1)).json()
      const b = await (await navbatOl(2)).json()
      assert.equal(a.yanaBor, true)
      assert.equal(b.yanaBor, false)
      assert.equal(a.navbatTopshiriqlar.length, 50)
      assert.equal(b.navbatTopshiriqlar[0].id, '51')
      assert.equal(b.navbatTopshiriqlar.at(-1).id, '71')
      db.kursMasalaTopshiriq.findMany = async () => { throw new Error('sinov') }
      assert.equal((await navbatOl(1)).status, 503)
    } finally { db.kursMasalaTopshiriq.findMany = aslNavbat }
    for (const [masalalar, status] of [[null,400], [[],409], [[{raqam:1,togriKalit:'8'}],409],
      [[{raqam:1,togriKalit:'8'},{raqam:1,togriKalit:'9'}],400]]) {
      const r = await adminMasalaRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method:'POST', headers:{'content-type':'application/json',origin:'https://www.jdakimyo.uz',host:'www.jdakimyo.uz'},
        body:{ amal:'savollar_saqla', toplamId:'mt_audit_1',masalalar },
      }))
      assert.equal(r.status, status)
    }

    const editor = await (await adminMasalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala?toplamId=mt_audit_1'))).json()
    const old = editor.toplam.tahrir
    assert.ok(old)
    const saqla = tahrir => adminMasalaRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
      method:'POST', headers:{'content-type':'application/json',origin:'https://www.jdakimyo.uz',host:'www.jdakimyo.uz'},
      body:{ amal:'savollar_saqla', toplamId:'mt_audit_1',masalalar:editor.toplam.masalalar, tahrir },
    }))
    assert.equal((await saqla('avvalgi')).status, 409)
    const oldTop = db.kursMasalaToplam.findUnique
    let yozuvlar = 0
    db.kursMasalaToplam.update = async () => ({ id:'mt_audit_1' })
    db.kursMasalaSavol.upsert = async () => { yozuvlar++ }
    db.kursMasalaSavol.findMany = async () => editor.toplam.masalalar.map(m => ({...m,updatedAt:new Date(100)}))
    const yozilgan = await saqla(old)
    assert.equal(yozilgan.status, 200)
    assert.equal(yozuvlar, 5)
    const keyin = (await yozilgan.json()).tahrir
    assert.notEqual(keyin, old)
    db.kursMasalaToplam.findUnique = async args => ({ ...await oldTop(args), masalalar: await db.kursMasalaSavol.findMany() })
    assert.equal((await saqla(old)).status, 409)
    assert.equal(yozuvlar, 5)
    db.kursMasalaToplam.findUnique = oldTop
    delete db.kursMasalaToplam.update
    delete db.kursMasalaSavol.upsert
    delete db.kursMasalaSavol.findMany

    // 6.2 Dars zanjiri "tekshirilmoqda" holatini aniq ko'rsatishi (IlovaDarsSheet uchun)
    const zanjir = darsZanjiriniHisobla({
      kurs: { id: 'kurs_ch1', otishFoiz: 80, quizKetmaKetSoni: 3, ketmaKet: false },
      masalaToplamlar: [
        { id: 'mt_audit_1', kursId: 'kurs_ch1', darsRaqam: 5, nomi: '5-dars masalalari', alohidaDars: true, masalaSoni: 5, yashilMin: 4, majburiy: true },
      ],
      masalaTopshiriqMap: {
        mt_audit_1: {
          yashilSoni: 0,
          otdi: false,
          avvalOtdi: false,
          holat: 'tekshirilmoqda',
          providerMeta: saqlanganTop1.providerMeta,
        },
      },
    })
    assert.equal(zanjir[0].masalalar[0].holat, 'tekshirilmoqda')
    assert.equal(zanjir[0].masalalar[0].tekshirilmoqda, true)

    // 6.3 Faol qulf (< 65s) vaqtida Admin qo'lda baholashi yoki AI qayta tekshirishi 409 qaytarishi (poyga himoyasi)
    db._state.setLockVaqt('mt_audit_1', 'u_talaba1', new Date())
    const bandQolda = await adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
        body: {
          amal: 'topshiriq_qolda_bahola',
          topshiriqId: saqlanganTop1.id,
          baholar: [{ raqam: 1, rang: MASALA_RANG.YASHIL }],
        },
      }),
    )
    assert.equal(bandQolda.status, 409)

    const bandQaytaAi = await adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
        body: { amal: 'topshiriq_qayta_tekshir', topshiriqId: saqlanganTop1.id },
      }),
    )
    assert.equal(bandQaytaAi.status, 409)
    db._state.setLockVaqt('mt_audit_1', 'u_talaba1', null)

    // 6.4 "tekshirilmoqda" turgan daftarda talaba "qayta_yechish" bossa — barcha navbat izlari va rasmlar tozalanadi
    mockState.session = { user: { id: 'u_talaba1', role: 'student' } }
    const qaytaRes = await masalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { amal: 'qayta_yechish', toplamId: 'mt_audit_1' },
      }),
    )
    assert.equal(qaytaRes.status, 200)
    const tozalanganTop = db._state.getTopshiriq('mt_audit_1', 'u_talaba1')
    assert.equal(tozalanganTop.holat, 'kutilmoqda')
    assert.equal(tozalanganTop.rasmUrllar.length, 0)
    assert.equal(tozalanganTop.providerMeta.navbatda, false)
    assert.equal(tozalanganTop.providerMeta.navbatSababi, null)
    assert.equal(tozalanganTop.providerMeta.navbatRasmSoni, 0)
    assert.deepEqual(tozalanganTop.providerMeta.navbatHashlar, [])

    // 6.5 Ko'p sahifali qisman uzilish (1-bet Anthropic 200, 2-bet Anthropic 503 -> Gemini 2-betni qutqaradi!)
    process.env.GEMINI_API_KEY = 'test-sandbox-gemini-key'
    let anthBetChaqiruv = 0
    let gemBetChaqiruv = 0
    globalThis.fetch = async (url) => {
      const u = String(url)
      if (u.includes('api.anthropic.com')) {
        anthBetChaqiruv += 1
        if (anthBetChaqiruv === 1) {
          return anthropicJsonJavob({
            rasmSifati: 'yaroqli',
            masalalar: [
              { yozilganRaqam: 1, mosRaqam: 1, hisobKalit: '8 g', yakuniyKalit: '8 g', yechimBor: true, yechimQadamlari: 'm = 0.2 * 40 = 8 g', mantiqTogri: true },
            ],
          })
        }
        return new Response('Overloaded', { status: 503 })
      }
      if (u.includes('generativelanguage.googleapis.com')) {
        gemBetChaqiruv += 1
        return geminiJsonJavob({
          rasmSifati: 'yaroqli',
          masalalar: [
            { yozilganRaqam: 2, mosRaqam: 2, hisobKalit: '11.2 L', yakuniyKalit: '11.2 L', yechimBor: true, yechimQadamlari: 'V = 0.5 * 22.4 = 11.2 L', mantiqTogri: true },
          ],
        })
      }
      throw new Error(`Kutilmagan URL: ${u}`)
    }

    const qismanNat = await daftarRasmlariniTekshir({
      rasmlar: [
        { buffer: Buffer.from(await pngFaylYasa(2048, 911).arrayBuffer()), mimeType: 'image/png' },
        { buffer: Buffer.from(await pngFaylYasa(2048, 912).arrayBuffer()), mimeType: 'image/png' },
      ],
      savollar: [
        { raqam: 1, shartMatn: '1-masala', togriKalit: '8 g', asosiySon: 8, birlik: 'g' },
        { raqam: 2, shartMatn: '2-masala', togriKalit: '11.2 L', asosiySon: 11.2, birlik: 'L' },
      ],
      toplam: { masalaSoni: 2, yashilMin: 2, binafshaMax: 0, kulrangMax: 0, sariqMax: 0, qizilMax: 0 },
    })
    assert.equal(qismanNat.ok, true)
    assert.equal(qismanNat.jami.yashilSoni, 2, 'Anthropic 2-betda yiqilganda Gemini 2-betni qutqarib ikkala masalani ham baholashi shart')
    assert.ok(gemBetChaqiruv >= 1)

    delete process.env.GEMINI_API_KEY // 6.5 dagi zaxira xizmat sinovi tugadi
    // 6.6 Admin kalitni o'zgartirgach "topshiriq_qayta_tekshir" bosilganda eski kalit bo'yicha YASHIL natija ko'r-ko'rona saqlanib qolmasligi
    globalThis.fetch = async (url) => {
      const u = String(url)
      if (u.startsWith('https://public.blob.vercel-storage.com/')) {
        const b = Buffer.from(await pngFaylYasa(2048, 920).arrayBuffer())
        return new Response(b, { status: 200, headers: { 'Content-Type': 'image/png' } })
      }
      return anthropicJsonJavob({
        rasmSifati: 'yaroqli',
        masalalar: [
          { yozilganRaqam: 1, mosRaqam: 1, hisobKalit: '8 g', yakuniyKalit: '8 g', yechimBor: true, yechimQadamlari: 'm = 0.2 * 40 = 8 g', mantiqTogri: true },
          { yozilganRaqam: 2, mosRaqam: 2, hisobKalit: '11.2 L', yakuniyKalit: '11.2 L', yechimBor: true, yechimQadamlari: 'V = 0.5 * 22.4 = 11.2 L', mantiqTogri: true },
          { yozilganRaqam: 3, mosRaqam: 3, hisobKalit: 'Fe3O4', yakuniyKalit: 'Fe3O4', yechimBor: true, yechimQadamlari: 'Fe:O = 3:4 -> Fe3O4', mantiqTogri: true },
          { yozilganRaqam: 4, mosRaqam: 4, hisobKalit: '44 g', yakuniyKalit: '44 g', yechimBor: true, yechimQadamlari: 'm = 1 * 44 = 44 g', mantiqTogri: true },
          { yozilganRaqam: 5, mosRaqam: 5, hisobKalit: '[Ne] 3s2 3p4', yakuniyKalit: '[Ne] 3s2 3p4', yechimBor: true, yechimQadamlari: '16S -> [Ne] 3s2 3p4', mantiqTogri: true },
        ],
      })
    }

    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    const t2Yukla = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 920)]))
    assert.equal(t2Yukla.status, 200)
    const t2YuklaJson = await t2Yukla.json()
    assert.equal(t2YuklaJson.jami.yashilSoni, 5)

    // Admin 1-masala to'g'ri kalitini "16 g" ga o'zgartiradi -> endi "8 g" javob YASHIL qolib ketmasligi kerak!
    db._state.setSavolKalit(1, '16 g', 16)
    const ol = () => masalaRoute.GET(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala?toplamId=mt_audit_1'))
    assert.equal((await (await ol()).json()).topshiriq.kalitEskirgan, true)
    const yangiBet = await masalaRoute.POST(multipartSorov('mt_audit_1', [pngFaylYasa(4096, 921)]))
    assert.equal(yangiBet.status, 409)
    assert.equal((await yangiBet.json()).kod, 'KALIT')
    const eskiYechim = await masalaRoute.POST(sorovYasa('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: { amal: 'yechim_och', toplamId: 'mt_audit_1', raqam: 1 },
    }))
    assert.equal(eskiYechim.status, 409)
    assert.equal((await eskiYechim.json()).kod, 'KALIT')
    mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
    const yangiKalitQayta = await adminMasalaRoute.POST(
      sorovYasa('https://www.jdakimyo.uz/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
        body: { amal: 'topshiriq_qayta_tekshir', topshiriqId: t2YuklaJson.topshiriq.id },
      }),
    )
    assert.equal(yangiKalitQayta.status, 200)
    const ykJson = await yangiKalitQayta.json()
    mockState.session = { user: { id: 'u_talaba2', role: 'student' } }
    assert.equal((await (await ol()).json()).topshiriq.kalitEskirgan, false)
    assert.equal(ykJson.jami.yashilSoni, 4, 'Kalit o‘zgargach qayta tekshiruvda eski 1-masala YASHIL saqlanib qolmasligi shart')
    assert.notEqual(ykJson.natijalar.find((n) => n.raqam === 1).rang, MASALA_RANG.YASHIL)
  })
})

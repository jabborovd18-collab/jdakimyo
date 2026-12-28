import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { authMaxfiyKaliti } from './auth-maxfiy-kalit.js'
import { sanaVaqt, toshkentSanaParsla } from './sana.js'

export const NAZORAT_SLUG = 'kimyo0dan-1-chorak'
export const SUKUT_OTISH_MIN = 20
export const SUKUT_KUNLIK_URINISH = 3
export const SUKUT_IP_KUNLIK_URINISH = 30
export const SUKUT_VAQT_LIMITI_DAQ = 30
export const SUKUT_VAQT_LIMITI_SONIYA = SUKUT_VAQT_LIMITI_DAQ * 60
export const VAQT_GRACE_SONIYA = 90
export const SUKUT_TG_HAVOLA = 'https://t.me/+YcPNh-DxBSk5Zjcy'
export const NAZORAT_KUN_MS = 24 * 60 * 60 * 1000

export const NAZORAT_ROBOTS_SARLAVHA = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
}

let keshlanganBank = null

/**
 * Savollar bazasini server diskidan o'qiydi va xotirada keshlaydi.
 * Mijoz kodidan bu modul import qilinmaydi (`node:fs` ham buni build vaqtida himoyalaydi).
 */
export function nazoratBankiniOqi() {
  if (keshlanganBank) return keshlanganBank
  const faylYoli = path.join(process.cwd(), 'data', 'nazorat', 'kimyo0dan-1-chorak.json')
  const xom = fs.readFileSync(faylYoli, 'utf8')
  const parsed = JSON.parse(xom)
  if (!Array.isArray(parsed?.savollar) || parsed.savollar.length === 0) {
    throw new Error('Nazorat savollar fayli buzuq yoki bo‘sh')
  }
  keshlanganBank = parsed
  return keshlanganBank
}

/**
 * `.env` dagi sozlamalarni xavfsiz o'qiydi. Noto'g'ri yozuv kelsa sukut qiymatlarga qaytadi.
 */
export function nazoratSozlamalari(env = process.env, jamiSavollar = 30) {
  const xomMin = Number.parseInt(String(env?.NAZORAT_OTISH_MIN ?? ''), 10)
  const otishMin =
    Number.isInteger(xomMin) && xomMin >= 1 && xomMin <= jamiSavollar
      ? xomMin
      : Math.min(SUKUT_OTISH_MIN, jamiSavollar)

  const xomKunlik = Number.parseInt(String(env?.NAZORAT_KUNLIK_URINISH ?? ''), 10)
  const kunlikUrinish =
    Number.isInteger(xomKunlik) && xomKunlik >= 1 && xomKunlik <= 100
      ? xomKunlik
      : SUKUT_KUNLIK_URINISH

  const xomIpKunlik = Number.parseInt(String(env?.NAZORAT_IP_KUNLIK_URINISH ?? ''), 10)
  const ipKunlikUrinish =
    Number.isInteger(xomIpKunlik) && xomIpKunlik >= 1 && xomIpKunlik <= 10000
      ? xomIpKunlik
      : SUKUT_IP_KUNLIK_URINISH

  const xomVaqtDaq = Number.parseInt(String(env?.NAZORAT_VAQT_LIMITI_DAQ ?? ''), 10)
  const vaqtLimitiDaqiqa =
    Number.isInteger(xomVaqtDaq) && xomVaqtDaq >= 5 && xomVaqtDaq <= 180
      ? xomVaqtDaq
      : SUKUT_VAQT_LIMITI_DAQ
  const vaqtLimitiSoniya = vaqtLimitiDaqiqa * 60

  const envTg =
    typeof env?.KIMYO0DAN_2CHORAK_TG_LINK === 'string'
      ? env.KIMYO0DAN_2CHORAK_TG_LINK.trim()
      : ''
  const tgHavola = envTg || SUKUT_TG_HAVOLA

  const kirishKodiSozlangan = Boolean(
    typeof env?.NAZORAT_KIRISH_KODI === 'string' && env.NAZORAT_KIRISH_KODI.trim(),
  )

  return {
    otishMin,
    kunlikUrinish,
    ipKunlikUrinish,
    vaqtLimitiDaqiqa,
    vaqtLimitiSoniya,
    tgHavola,
    kirishKodiSozlangan,
  }
}

/**
 * Kirish kodini faqat serverda, bosh va oxirgi bo'shliqlarni olib tashlab,
 * katta-kichik harfni farqlamasdan va doimiy vaqtda (`timingSafeEqual`) tekshiradi.
 */
export function nazoratKirishKodiniTekshir(kiritilgan, env = process.env, maxfiyKalit = null) {
  const kutilganXom =
    typeof env?.NAZORAT_KIRISH_KODI === 'string' ? env.NAZORAT_KIRISH_KODI.trim() : ''
  if (!kutilganXom) return false
  if (typeof kiritilgan !== 'string') return false

  const tozaKiritilgan = kiritilgan.trim().toUpperCase()
  if (!tozaKiritilgan || tozaKiritilgan.length > 64) return false
  const tozaKutilgan = kutilganXom.toUpperCase()

  const sir =
    maxfiyKalit ||
    env?.AUTH_SECRET ||
    env?.NEXTAUTH_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'nazorat-kod-solishtiruv'

  const h1 = createHmac('sha256', sir).update(`nazorat-kod/v1/${tozaKiritilgan}`).digest()
  const h2 = createHmac('sha256', sir).update(`nazorat-kod/v1/${tozaKutilgan}`).digest()
  return timingSafeEqual(h1, h2)
}

/**
 * Ism bo'yicha (shaxsiy limit, sukut 3) va IP bo'yicha (CGNAT/Wi-Fi hisobga olingan spam to'sig'i, sukut 30)
 * sutkalik urinish chegarasini alohida-alohida tekshiradi.
 */
export function nazoratKunlikLimitTekshir({
  ismSoni,
  ipSoni,
  kunlikUrinish = SUKUT_KUNLIK_URINISH,
  ipKunlikUrinish = SUKUT_IP_KUNLIK_URINISH,
}) {
  if (ismSoni >= kunlikUrinish) {
    return {
      ok: false,
      sabab: 'ism',
      xato: `Sutkasiga ko‘pi bilan ${kunlikUrinish} marta topshirish mumkin. Mavzularni takrorlab, 24 soatdan keyin qayta urinib ko‘ring.`,
    }
  }
  if (ipSoni >= ipKunlikUrinish) {
    return {
      ok: false,
      sabab: 'ip',
      xato: 'Ushbu tarmoqdan bugungi urinishlar chegarasiga yetildi. Birozdan so‘ng qayta urinib ko‘ring.',
    }
  }
  return { ok: true }
}

function bittaIsmTekshir(qiymat) {
  if (typeof qiymat !== 'string') return ''
  const toza = qiymat.trim().replace(/\s+/g, ' ').normalize('NFC')
  if (toza.length < 2 || toza.length > 60) return ''
  const harflar = toza.match(/\p{L}/gu) || []
  if (harflar.length < 2) return ''
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .’‘ʻʼ'-]*$/u.test(toza)) return ''
  return toza
}

/**
 * Ism va familiyani alohida tekshiradi (har birida kamida 2 tadan harf bo'lishi shart)
 * va sutkalik urinishlarni solishtirish uchun yagona `ismKaliti` yasaydi.
 */
export function nazoratIsmFamiliyaTekshir(ismXom, familiyaXom) {
  const ism = bittaIsmTekshir(ismXom)
  if (!ism) {
    return { ok: false, xato: 'Ismingizni to‘g‘ri kiriting (kamida 2 ta harf).' }
  }
  const familiya = bittaIsmTekshir(familiyaXom)
  if (!familiya) {
    return { ok: false, xato: 'Familiyangizni to‘g‘ri kiriting (kamida 2 ta harf).' }
  }

  // O‘zbek tutuq va o‘/g‘ belgilarining turli ko‘rinishlarini bitta shaklga keltiramiz
  // va so‘z boshi/oxiridagi nuqta/defislarni olib tashlaymiz (`Karimov.` === `Karimov`).
  const ismKaliti = `${ism} ${familiya}`
    .toLowerCase()
    .replace(/[’‘ʻʼ']/g, "'")
    .replace(/(^|\s)[.\-]+|[.\-]+(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

  return { ok: true, ism, familiya, ismKaliti }
}

/**
 * Xom IP manzilni bazada ochiq saqlamaslik uchun server siri bilan HMAC-SHA256 qiladi.
 */
export function nazoratIpXeshi(ip, maxfiyKalit = null) {
  if (typeof ip !== 'string') return null
  const toza = ip.trim().toLowerCase()
  if (!toza) return null
  const sir = maxfiyKalit || authMaxfiyKaliti()
  return createHmac('sha256', sir).update(`nazorat-ip/v1/${toza}`).digest('hex')
}

function urinishImzosi(tana, maxfiyKalit = null) {
  const sir = maxfiyKalit || authMaxfiyKaliti()
  return createHmac('sha256', sir).update(`nazorat-urinish/v1/${tana}`).digest()
}

/**
 * Urinish ID sini HMAC bilan imzolaydi — boshqa o'quvchi taxminiy ID yuborib
 * birovning urinishini o'qiy yoki yakunlay olmasligi uchun.
 */
export function nazoratTokenYarat(urinishId, maxfiyKalit = null) {
  const tana = Buffer.from(JSON.stringify({ id: urinishId, v: 1 }), 'utf8').toString('base64url')
  const yozuv = urinishImzosi(tana, maxfiyKalit).toString('base64url')
  return `${tana}.${yozuv}`
}

export function nazoratTokenniOch(token, maxfiyKalit = null) {
  if (typeof token !== 'string' || token.length < 10 || token.length > 512) return null
  const qismlar = token.split('.')
  if (qismlar.length !== 2) return null
  const [tana, yozuv] = qismlar
  let kelgan
  try {
    kelgan = Buffer.from(yozuv, 'base64url')
  } catch {
    return null
  }
  const kutilgan = urinishImzosi(tana, maxfiyKalit)
  if (kelgan.length !== kutilgan.length || !timingSafeEqual(kelgan, kutilgan)) return null
  try {
    const parsed = JSON.parse(Buffer.from(tana, 'base64url').toString('utf8'))
    if (parsed?.v !== 1 || typeof parsed?.id !== 'string' || !parsed.id) return null
    return { urinishId: parsed.id }
  } catch {
    return null
  }
}

function massivniAralashtir(uzunlik) {
  const massiv = Array.from({ length: uzunlik }, (_, i) => i)
  for (let i = uzunlik - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1)
    const vaqtincha = massiv[i]
    massiv[i] = massiv[j]
    massiv[j] = vaqtincha
  }
  return massiv
}

/**
 * Har yangi urinish uchun savollar va har savoldagi 4 ta variant tartibini aralashtiradi.
 */
export function nazoratTartibYarat(jamiSavollar = 30, variantSoni = 4) {
  const savolTartibi = massivniAralashtir(jamiSavollar)
  const variantTartibi = Array.from({ length: jamiSavollar }, () => massivniAralashtir(variantSoni))
  return { savolTartibi, variantTartibi }
}

/**
 * Mijozga yuboriladigan xavfsiz savollar ro'yxati (`togri` va `izoh` mutlaqo olib tashlangan).
 */
export function mijozSavollariniTuz(bankSavollar, savolTartibi, variantTartibi) {
  return savolTartibi.map((savolIndeksi, k) => {
    const asl = bankSavollar[savolIndeksi]
    const vTartib = variantTartibi[k]
    return {
      tartib: k + 1,
      mavzuRaqami: asl.mavzu_raqami,
      mavzu: asl.mavzu,
      savol: asl.savol,
      variantlar: vTartib.map((vi) => asl.variantlar[vi]),
    }
  })
}

/**
 * Javoblar massivini tekshiradi: uzunligi savollar soniga teng, har biri `null` yoki `0..3`.
 */
export function nazoratJavoblarniTekshir(javoblar, jamiSavollar = 30, variantSoni = 4) {
  if (!Array.isArray(javoblar) || javoblar.length !== jamiSavollar) return false
  return javoblar.every(
    (j) => j === null || (Number.isInteger(j) && j >= 0 && j < variantSoni),
  )
}

/**
 * Buzuq yoki uzunligi mos kelmagan javoblar massivini xavfsiz normallashtiradi.
 */
export function nazoratJavoblarniNormalla(raw, jamiSavollar = 30, variantSoni = 4) {
  return Array.from({ length: jamiSavollar }, (_, i) => {
    const v = Array.isArray(raw) ? raw[i] : null
    return Number.isInteger(v) && v >= 0 && v < variantSoni ? v : null
  })
}

/**
 * Serverda javoblarni asl `savollar.json` bilan solishtirib baholaydi.
 */
export function nazoratniBahola({
  bankSavollar,
  savolTartibi,
  variantTartibi,
  javoblar,
  otishMin = SUKUT_OTISH_MIN,
}) {
  if (
    !Array.isArray(bankSavollar) ||
    !Array.isArray(savolTartibi) ||
    !Array.isArray(variantTartibi) ||
    savolTartibi.length === 0 ||
    variantTartibi.length !== savolTartibi.length ||
    !nazoratJavoblarniTekshir(javoblar, savolTartibi.length)
  ) {
    return null
  }

  let ball = 0
  let javobsizSoni = 0
  const xatoMavzularMap = new Map()

  for (let k = 0; k < savolTartibi.length; k += 1) {
    const asl = bankSavollar[savolTartibi[k]]
    const vTartib = variantTartibi[k]
    if (!asl || !Array.isArray(vTartib) || vTartib.length !== asl.variantlar.length) {
      return null
    }

    const tanlangan = javoblar[k]
    if (tanlangan === null) javobsizSoni += 1
    const aslTanlangan = tanlangan === null ? null : vTartib[tanlangan]
    const togriTopdi = aslTanlangan === asl.togri

    if (togriTopdi) {
      ball += 1
    } else {
      const kalit = `${asl.mavzu_raqami}:${asl.mavzu}`
      const oldingi = xatoMavzularMap.get(kalit)
      if (oldingi) {
        oldingi.xatoSoni += 1
      } else {
        xatoMavzularMap.set(kalit, {
          mavzuRaqami: asl.mavzu_raqami,
          mavzu: asl.mavzu,
          xatoSoni: 1,
        })
      }
    }
  }

  const jami = savolTartibi.length
  const xatoSoni = Math.max(0, jami - ball - javobsizSoni)
  const foiz = Math.round((ball / jami) * 1000) / 10
  const otdi = ball >= otishMin
  const takrorlashMavzulari = [...xatoMavzularMap.values()].sort(
    (a, b) => a.mavzuRaqami - b.mavzuRaqami,
  )

  return {
    ball,
    jami,
    xatoSoni,
    javobsizSoni,
    foiz,
    otdi,
    takrorlashMavzulari,
  }
}

/**
 * Test yakunida o'quvchiga qaytariladigan savollar tahlili.
 * Qat'iy anti-shpargalka kafolati: `otdi !== true` bo'lganda
 * `togriHarf`, `togriMatn` va `izoh` maydonlari obyektga umuman qo'shilmaydi.
 */
export function mijozSavollarTahliliniTuz({
  bankSavollar,
  savolTartibi,
  variantTartibi,
  javoblar,
  otdi,
}) {
  if (
    !Array.isArray(bankSavollar) ||
    !Array.isArray(savolTartibi) ||
    !Array.isArray(variantTartibi) ||
    !Array.isArray(javoblar)
  ) {
    return []
  }

  const harflar = ['A', 'B', 'C', 'D']
  const tahlil = []

  for (let k = 0; k < savolTartibi.length; k += 1) {
    const asl = bankSavollar[savolTartibi[k]]
    const vTartib = variantTartibi[k]
    if (!asl || !Array.isArray(vTartib)) continue

    const tanlanganIndeks = javoblar[k] ?? null
    const javobBerildi =
      tanlanganIndeks !== null &&
      Number.isInteger(tanlanganIndeks) &&
      tanlanganIndeks >= 0 &&
      tanlanganIndeks < vTartib.length

    const aslTanlangan = javobBerildi ? vTartib[tanlanganIndeks] : null
    const togriEkranIndeksi = vTartib.indexOf(asl.togri)
    const togri = aslTanlangan === asl.togri

    const qator = {
      tartib: k + 1,
      mavzuRaqami: asl.mavzu_raqami,
      mavzu: asl.mavzu,
      savol: asl.savol,
      javobBerildi,
      togri,
      tanlanganHarf: javobBerildi ? harflar[tanlanganIndeks] : null,
      tanlanganMatn: javobBerildi ? asl.variantlar[aslTanlangan] : null,
    }

    if (otdi === true) {
      qator.togriHarf = togriEkranIndeksi >= 0 ? harflar[togriEkranIndeksi] : null
      qator.togriMatn = asl.variantlar[asl.togri]
      qator.izoh = asl.izoh || ''
    }

    tahlil.push(qator)
  }

  return tahlil
}

/**
 * O'quvchiga qaytariladigan yakuniy javob.
 * Telegram havolasi FAQAT `otdi === true` bo'lganda beriladi.
 * `bankSavollar` berilsa, test oxiridagi savollar tahlili qo'shiladi (o'tmaganlar uchun javobsiz).
 */
export function mijozNatijasiniTuz({
  urinish,
  baho,
  otishMin = SUKUT_OTISH_MIN,
  tgHavola,
  qolganUrinish = null,
  bankSavollar = null,
  savollarTahlili = null,
  vaqtLimitiSoniya = SUKUT_VAQT_LIMITI_SONIYA,
  muddatTugagan = false,
}) {
  const jami = baho.jami || 30
  let javobsizSoni = baho.javobsizSoni
  if (typeof javobsizSoni !== 'number') {
    javobsizSoni = Array.isArray(urinish?.javoblar)
      ? urinish.javoblar.filter((j) => j === null || j === undefined).length
      : 0
  }
  const xatoSoni =
    typeof baho.xatoSoni === 'number'
      ? baho.xatoSoni
      : Math.max(0, jami - baho.ball - javobsizSoni)

  const natija = {
    urinishId: urinish.id,
    ism: urinish.ism,
    familiya: urinish.familiya,
    ball: baho.ball,
    jami,
    xatoSoni,
    javobsizSoni,
    foiz: baho.foiz,
    otdi: baho.otdi,
    otishMin,
    otishFoiz: Math.round((otishMin / jami) * 100),
    vaqtLimitiSoniya,
    muddatTugagan: Boolean(muddatTugagan),
    sarflanganSoniya: urinish.sarflanganSoniya ?? null,
    yakunlanganVaqt: urinish.yakunlanganVaqt ?? null,
    takrorlashMavzulari: baho.otdi ? [] : baho.takrorlashMavzulari,
  }

  if (qolganUrinish !== null && !baho.otdi) {
    natija.qolganUrinish = Math.max(0, qolganUrinish)
  }

  if (baho.otdi && tgHavola) {
    natija.tgHavola = tgHavola
  }

  if (Array.isArray(savollarTahlili)) {
    natija.savollarTahlili = savollarTahlili.map((s) => {
      if (baho.otdi === true) return s
      const { togriHarf: _a, togriMatn: _b, izoh: _c, ...xavfsiz } = s
      return xavfsiz
    })
  } else if (
    Array.isArray(bankSavollar) &&
    Array.isArray(urinish?.savolTartibi) &&
    Array.isArray(urinish?.variantTartibi) &&
    Array.isArray(urinish?.javoblar)
  ) {
    natija.savollarTahlili = mijozSavollarTahliliniTuz({
      bankSavollar,
      savolTartibi: urinish.savolTartibi,
      variantTartibi: urinish.variantTartibi,
      javoblar: urinish.javoblar,
      otdi: baho.otdi,
    })
  }

  return natija
}

/**
 * `/api/nazorat/boshlash` yadro mantiqi — kodni serverda qayta tekshiradi,
 * ism va IP limitlarini alohida hisoblaydi va aralashtirilgan urinish yaratadi.
 */
export async function nazoratBoshlashBajar({
  tana,
  ip,
  db,
  env = process.env,
  maxfiyKalit = null,
  kodCheklovTekshir = async () => ({ ok: true }),
  kodXatoQayd = async () => {},
  kutishMatn = (s) => `${Math.ceil(s / 60)} daqiqa`,
}) {
  if (!tana || typeof tana !== 'object') {
    return Response.json(
      { error: 'So‘rov ma’lumotlari yaroqsiz.' },
      { status: 400, headers: NAZORAT_ROBOTS_SARLAVHA },
    )
  }

  const kodCheklov = await kodCheklovTekshir('nazoratkod', ip)
  if (!kodCheklov.ok) {
    return Response.json(
      {
        error: `Juda ko‘p noto‘g‘ri kod kiritildi. ${kutishMatn(kodCheklov.kutish)}dan keyin qayta urinib ko‘ring.`,
      },
      { status: 429, headers: NAZORAT_ROBOTS_SARLAVHA },
    )
  }

  if (!nazoratKirishKodiniTekshir(tana.kod, env, maxfiyKalit)) {
    await kodXatoQayd('nazoratkod', ip)
    return Response.json(
      { error: 'Kirish kodi noto‘g‘ri' },
      { status: 400, headers: NAZORAT_ROBOTS_SARLAVHA },
    )
  }

  const tekshiruv = nazoratIsmFamiliyaTekshir(tana.ism, tana.familiya)
  if (!tekshiruv.ok) {
    return Response.json(
      { error: tekshiruv.xato },
      { status: 400, headers: NAZORAT_ROBOTS_SARLAVHA },
    )
  }

  const bank = nazoratBankiniOqi()
  const jamiSavollar = bank.savollar.length
  const { kunlikUrinish, ipKunlikUrinish, otishMin, vaqtLimitiDaqiqa, vaqtLimitiSoniya } =
    nazoratSozlamalari(env, jamiSavollar)
  const ipXeshi = nazoratIpXeshi(ip, maxfiyKalit)
  const chegaraVaqti = new Date(Date.now() - NAZORAT_KUN_MS)

  const { ism, familiya, ismKaliti } = tekshiruv
  const { savolTartibi, variantTartibi } = nazoratTartibYarat(jamiSavollar, 4)
  const boshlangichJavoblar = Array.from({ length: jamiSavollar }, () => null)

  const natija = await db.$transaction(async (tx) => {
    // PostgreSQL muhitida parallel so'rovlar 3/kun va 30/IP limitlarini chetlab o'tmasligi uchun
    if (typeof tx.$executeRaw === 'function') {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`nazorat:ism:${ismKaliti}`}))`
      if (ipXeshi) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`nazorat:ip:${ipXeshi}`}))`
      }
    }

    const [ismSoni, ipSoni] = await Promise.all([
      tx.nazoratUrinish.count({
        where: {
          nazoratSlug: NAZORAT_SLUG,
          ismKaliti,
          boshlanganVaqt: { gte: chegaraVaqti },
        },
      }),
      ipXeshi
        ? tx.nazoratUrinish.count({
            where: {
              nazoratSlug: NAZORAT_SLUG,
              ipXeshi,
              boshlanganVaqt: { gte: chegaraVaqti },
            },
          })
        : Promise.resolve(0),
    ])

    const limitHolat = nazoratKunlikLimitTekshir({
      ismSoni,
      ipSoni,
      kunlikUrinish,
      ipKunlikUrinish,
    })
    if (!limitHolat.ok) {
      return { rad: true, xato: limitHolat.xato }
    }

    const yaratilgan = await tx.nazoratUrinish.create({
      data: {
        nazoratSlug: NAZORAT_SLUG,
        ism,
        familiya,
        ismKaliti,
        ipXeshi,
        savolTartibi,
        variantTartibi,
        javoblar: boshlangichJavoblar,
        holat: 'jarayonda',
        jamiSavollar,
      },
      select: {
        id: true,
        boshlanganVaqt: true,
      },
    })

    return { rad: false, yaratilgan }
  })

  if (natija.rad) {
    return Response.json(
      { error: natija.xato },
      { status: 429, headers: NAZORAT_ROBOTS_SARLAVHA },
    )
  }

  const boshMs = new Date(natija.yaratilgan.boshlanganVaqt).getTime()
  const tugashVaqti = new Date(boshMs + vaqtLimitiSoniya * 1000).toISOString()
  const serverHozir = new Date().toISOString()

  const token = nazoratTokenYarat(natija.yaratilgan.id, maxfiyKalit)
  const savollar = mijozSavollariniTuz(bank.savollar, savolTartibi, variantTartibi)

  return Response.json(
    {
      urinishId: natija.yaratilgan.id,
      token,
      ism,
      familiya,
      boshlanganVaqt: natija.yaratilgan.boshlanganVaqt,
      tugashVaqti,
      serverHozir,
      vaqtLimitiDaqiqa,
      vaqtLimitiSoniya,
      otishMin,
      otishFoiz: Math.round((otishMin / jamiSavollar) * 100),
      savollar,
    },
    { status: 200, headers: NAZORAT_ROBOTS_SARLAVHA },
  )
}

/**
 * Admin panel uchun bitta urinishning 30 ta savol bo'yicha to'liq tahlili.
 * Faqat `/api/admin/nazorat` ichida chaqiriladi.
 */
export function nazoratTafsilotiniTuz({ bankSavollar, savolTartibi, variantTartibi, javoblar }) {
  return mijozSavollarTahliliniTuz({
    bankSavollar,
    savolTartibi,
    variantTartibi,
    javoblar,
    otdi: true,
  })
}

function oquvchiKalitiniOl(u) {
  if (typeof u?.ismKaliti === 'string' && u.ismKaliti.trim()) {
    return u.ismKaliti.trim()
  }
  return `${u?.ism || ''} ${u?.familiya || ''}`
    .toLowerCase()
    .replace(/[’‘ʻʼ']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function engYaxshiUrinishniTanla(a, b) {
  const ballA = Number(a.ball) || 0
  const ballB = Number(b.ball) || 0
  if (ballB !== ballA) return ballB - ballA
  const vaqtA =
    a.sarflanganSoniya !== null && a.sarflanganSoniya !== undefined
      ? Number(a.sarflanganSoniya)
      : Number.POSITIVE_INFINITY
  const vaqtB =
    b.sarflanganSoniya !== null && b.sarflanganSoniya !== undefined
      ? Number(b.sarflanganSoniya)
      : Number.POSITIVE_INFINITY
  if (vaqtA !== vaqtB) return vaqtA - vaqtB
  const sA = new Date(a.yakunlanganVaqt || a.boshlanganVaqt || 0).getTime()
  const sB = new Date(b.yakunlanganVaqt || b.boshlanganVaqt || 0).getTime()
  return sB - sA
}

function noyobUrinishlarniOl(urinishlar) {
  const guruh = new Map()
  for (const u of urinishlar) {
    const kalit = oquvchiKalitiniOl(u) || u.id
    const oldingi = guruh.get(kalit)
    if (!oldingi) {
      guruh.set(kalit, { engYaxshi: u, soni: 1 })
    } else {
      oldingi.soni += 1
      if (engYaxshiUrinishniTanla(oldingi.engYaxshi, u) > 0) {
        oldingi.engYaxshi = u
      }
    }
  }
  return [...guruh.values()].map(({ engYaxshi, soni }) => ({
    ...engYaxshi,
    urinishSoni: soni,
  }))
}

/**
 * Admin panel tepasidagi umumiy statistika, 16 dars bo'yicha o'zlashtirish,
 * ball taqsimoti va barcha 30 ta savol xato tahlilini hisoblaydi.
 */
export function nazoratStatistikasiniHisobla(
  urinishlar,
  bankSavollar,
  faolUrinishlarSoni = 0,
  otishMin = SUKUT_OTISH_MIN,
) {
  const jamiTopshirganlar = urinishlar.length

  const ballTaqsimoti = [
    { oraliq: '0–9', min: 0, max: 9, soni: 0, otdi: 9 >= otishMin && 0 >= otishMin },
    { oraliq: '10–14', min: 10, max: 14, soni: 0, otdi: 10 >= otishMin },
    { oraliq: '15–19', min: 15, max: 19, soni: 0, otdi: 15 >= otishMin },
    { oraliq: '20–24', min: 20, max: 24, soni: 0, otdi: 20 >= otishMin },
    { oraliq: '25–30', min: 25, max: 30, soni: 0, otdi: 25 >= otishMin },
  ]

  const mavzuMap = new Map()
  for (const s of bankSavollar) {
    const raqam = s.mavzu_raqami
    const oldingi = mavzuMap.get(raqam)
    if (oldingi) {
      oldingi.savolSoni += 1
    } else {
      mavzuMap.set(raqam, {
        mavzuRaqami: raqam,
        mavzu: s.mavzu,
        savolSoni: 1,
        jamiJavob: 0,
        togriSoni: 0,
        xatoSoni: 0,
        togriFoizi: 0,
      })
    }
  }

  const savolXatoSanoq = bankSavollar.map((s, indeks) => ({
    indeks,
    id: s.id,
    savolRaqami: indeks + 1,
    mavzuRaqami: s.mavzu_raqami,
    mavzu: s.mavzu,
    savol: s.savol,
    xatoSoni: 0,
    jamiUrinish: 0,
  }))

  if (jamiTopshirganlar === 0) {
    return {
      jamiTopshirganlar: 0,
      faolUrinishlarSoni,
      noyobOquvchilar: 0,
      noyobOtganlar: 0,
      otganlarSoni: 0,
      otganlarFoizi: 0,
      ortachaBall: 0,
      ortachaFoiz: 0,
      ortachaVaqtSoniya: 0,
      ballTaqsimoti,
      mavzuStatistika: [...mavzuMap.values()].sort((a, b) => a.mavzuRaqami - b.mavzuRaqami),
      engKopXatoSavollar: [],
      barchaSavollarStat: savolXatoSanoq.map((s) => ({
        id: s.id,
        savolRaqami: s.savolRaqami,
        mavzuRaqami: s.mavzuRaqami,
        mavzu: s.mavzu,
        savol: s.savol,
        xatoSoni: 0,
        jamiUrinish: 0,
        xatoFoizi: 0,
        togriFoizi: 0,
      })),
    }
  }

  let otganlarSoni = 0
  let jamiBall = 0
  let jamiFoiz = 0
  let vaqtYigindi = 0
  let vaqtSoni = 0
  const noyobSet = new Set()
  const noyobOtganSet = new Set()

  for (const u of urinishlar) {
    const ball = Number(u.ball) || 0
    if (u.otdi) otganlarSoni += 1
    jamiBall += ball
    jamiFoiz += Number(u.foiz) || 0

    const oKalit = oquvchiKalitiniOl(u)
    if (oKalit) {
      noyobSet.add(oKalit)
      if (u.otdi) noyobOtganSet.add(oKalit)
    }

    if (
      u.sarflanganSoniya !== null &&
      u.sarflanganSoniya !== undefined &&
      Number.isFinite(Number(u.sarflanganSoniya))
    ) {
      vaqtYigindi += Math.max(0, Number(u.sarflanganSoniya))
      vaqtSoni += 1
    }

    const bucket = ballTaqsimoti.find((b) => ball >= b.min && ball <= b.max)
    if (bucket) bucket.soni += 1
    else if (ball > 30) ballTaqsimoti[ballTaqsimoti.length - 1].soni += 1

    const sTartib = u.savolTartibi
    const vTartib = u.variantTartibi
    const javoblar = u.javoblar
    if (!Array.isArray(sTartib) || !Array.isArray(vTartib) || !Array.isArray(javoblar)) continue

    for (let k = 0; k < sTartib.length; k += 1) {
      const bankIndeks = sTartib[k]
      const asl = bankSavollar[bankIndeks]
      const stat = savolXatoSanoq[bankIndeks]
      const mStat = asl ? mavzuMap.get(asl.mavzu_raqami) : null
      const vMap = vTartib[k]
      if (!asl || !stat || !Array.isArray(vMap)) continue

      stat.jamiUrinish += 1
      if (mStat) mStat.jamiJavob += 1

      const tanlangan = javoblar[k]
      const aslTanlangan =
        tanlangan !== null && Number.isInteger(tanlangan) && tanlangan >= 0 && tanlangan < vMap.length
          ? vMap[tanlangan]
          : null

      if (aslTanlangan !== asl.togri) {
        stat.xatoSoni += 1
        if (mStat) mStat.xatoSoni += 1
      } else if (mStat) {
        mStat.togriSoni += 1
      }
    }
  }

  const mavzuStatistika = [...mavzuMap.values()]
    .map((m) => ({
      ...m,
      togriFoizi: m.jamiJavob > 0 ? Math.round((m.togriSoni / m.jamiJavob) * 1000) / 10 : 0,
    }))
    .sort((a, b) => a.mavzuRaqami - b.mavzuRaqami)

  const barchaSavollarStat = savolXatoSanoq
    .map((s) => {
      const xatoFoizi =
        s.jamiUrinish > 0 ? Math.round((s.xatoSoni / s.jamiUrinish) * 1000) / 10 : 0
      const togriFoizi =
        s.jamiUrinish > 0 ? Math.round(((s.jamiUrinish - s.xatoSoni) / s.jamiUrinish) * 1000) / 10 : 0
      return {
        id: s.id,
        savolRaqami: s.savolRaqami,
        mavzuRaqami: s.mavzuRaqami,
        mavzu: s.mavzu,
        savol: s.savol,
        xatoSoni: s.xatoSoni,
        jamiUrinish: s.jamiUrinish,
        xatoFoizi,
        togriFoizi,
      }
    })
    .sort(
      (a, b) => b.xatoFoizi - a.xatoFoizi || b.xatoSoni - a.xatoSoni || a.savolRaqami - b.savolRaqami,
    )

  const engKopXatoSavollar = barchaSavollarStat
    .filter((s) => s.xatoSoni > 0)
    .slice(0, 5)

  return {
    jamiTopshirganlar,
    faolUrinishlarSoni,
    noyobOquvchilar: noyobSet.size,
    noyobOtganlar: noyobOtganSet.size,
    otganlarSoni,
    otganlarFoizi: Math.round((otganlarSoni / jamiTopshirganlar) * 1000) / 10,
    ortachaBall: Math.round((jamiBall / jamiTopshirganlar) * 10) / 10,
    ortachaFoiz: Math.round((jamiFoiz / jamiTopshirganlar) * 10) / 10,
    ortachaVaqtSoniya: vaqtSoni > 0 ? Math.round(vaqtYigindi / vaqtSoni) : 0,
    ballTaqsimoti,
    mavzuStatistika,
    engKopXatoSavollar,
    barchaSavollarStat,
  }
}

export function soniyaMatni(soniya) {
  if (soniya === null || soniya === undefined || Number.isNaN(Number(soniya))) return '—'
  const s = Math.max(0, Math.floor(Number(soniya)))
  const daqiqa = Math.floor(s / 60)
  const qoldiq = s % 60
  if (daqiqa === 0) return `${qoldiq} son`
  return `${daqiqa} daq ${qoldiq} son`
}

function csvKatak(qiymat) {
  let matn = qiymat === null || qiymat === undefined ? '' : String(qiymat)
  // Excel formula injection himoyasi: ism katakchasiga `=CMD|...` yozilsa ishga tushib ketmasin
  if (/^[=+\-@]/.test(matn)) {
    matn = `'${matn}`
  }
  return `"${matn.replace(/"/g, '""')}"`
}

/**
 * Excel o'zbekcha harflar va kimyoviy indekslarni buzmasdan ochishi uchun UTF-8 BOM bilan CSV qaytaradi.
 */
export function nazoratCsvYasa(urinishlar) {
  const sarlavha = [
    '№',
    'Ism',
    'Familiya',
    'Ball',
    'Jami savol',
    'Foiz (%)',
    'Holat',
    'Sana va vaqt (Toshkent)',
    'Sarflangan vaqt',
    'Boshlangan vaqt (Toshkent)',
  ]

  const qatorlar = [sarlavha.map(csvKatak).join(',')]

  urinishlar.forEach((u, idx) => {
    const holatMatn =
      u.holat === 'jarayonda' ? 'Jarayonda' : u.otdi ? 'O‘tdi' : 'O‘tmadi'
    qatorlar.push(
      [
        idx + 1,
        u.ism,
        u.familiya,
        u.ball ?? 0,
        u.jamiSavollar ?? 30,
        u.foiz ?? 0,
        holatMatn,
        sanaVaqt(u.yakunlanganVaqt || u.boshlanganVaqt),
        soniyaMatni(u.sarflanganSoniya),
        u.boshlanganVaqt ? sanaVaqt(u.boshlanganVaqt) : '—',
      ]
        .map(csvKatak)
        .join(','),
    )
  })

  return `\uFEFF${qatorlar.join('\r\n')}\r\n`
}

const ADMIN_SAHIFA_HAJMI = 30

function sanaChegarasiniOl(qiymat, kunOxiri = false) {
  if (typeof qiymat !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(qiymat.trim())) return null
  const bosh = toshkentSanaParsla(`${qiymat.trim()}T00:00`)
  if (!bosh) return null
  return kunOxiri ? new Date(bosh.getTime() + NAZORAT_KUN_MS) : bosh
}

function filtrShartiniYasa(params, holatOverride = null) {
  const holat = holatOverride || params.get('holat') || 'barchasi'
  const where = {
    nazoratSlug: NAZORAT_SLUG,
    holat: holat === 'jarayonda' ? 'jarayonda' : 'yakunlandi',
  }

  if (holat === 'otgan') where.otdi = true
  else if (holat === 'otmagan') where.otdi = false

  const qidiruv = (params.get('qidiruv') || '').trim()
  if (qidiruv && qidiruv.length <= 100) {
    const norm = qidiruv.toLowerCase().replace(/[’‘ʻʼ']/g, "'").replace(/\s+/g, ' ')
    where.OR = [
      { ism: { contains: qidiruv, mode: 'insensitive' } },
      { familiya: { contains: qidiruv, mode: 'insensitive' } },
      { ismKaliti: { contains: norm } },
    ]
  }

  const dan = sanaChegarasiniOl(params.get('dan'), false)
  const gacha = sanaChegarasiniOl(params.get('gacha'), true)
  if (dan || gacha) {
    const vaqtMaydon = holat === 'jarayonda' ? 'boshlanganVaqt' : 'yakunlanganVaqt'
    where[vaqtMaydon] = {}
    if (dan) where[vaqtMaydon].gte = dan
    if (gacha) where[vaqtMaydon].lt = gacha
  }

  return where
}

function saralashTartibi(saralash, holat) {
  if (holat === 'jarayonda') return [{ boshlanganVaqt: 'desc' }, { id: 'desc' }]
  switch (saralash) {
    case 'ball_desc':
      return [
        { ball: { sort: 'desc', nulls: 'last' } },
        { sarflanganSoniya: { sort: 'asc', nulls: 'last' } },
        { yakunlanganVaqt: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ]
    case 'ball_asc':
      return [
        { ball: { sort: 'asc', nulls: 'last' } },
        { yakunlanganVaqt: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ]
    case 'vaqt_asc':
      return [
        { sarflanganSoniya: { sort: 'asc', nulls: 'last' } },
        { ball: { sort: 'desc', nulls: 'last' } },
        { id: 'desc' },
      ]
    default:
      return [{ yakunlanganVaqt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }]
  }
}

function qatorlarniSarala(qatorlar, saralash) {
  const nusxa = [...qatorlar]
  nusxa.sort((a, b) => {
    const vaqtA =
      a.sarflanganSoniya !== null && a.sarflanganSoniya !== undefined
        ? Number(a.sarflanganSoniya)
        : Number.POSITIVE_INFINITY
    const vaqtB =
      b.sarflanganSoniya !== null && b.sarflanganSoniya !== undefined
        ? Number(b.sarflanganSoniya)
        : Number.POSITIVE_INFINITY
    const sA = new Date(a.yakunlanganVaqt || a.boshlanganVaqt || 0).getTime()
    const sB = new Date(b.yakunlanganVaqt || b.boshlanganVaqt || 0).getTime()

    switch (saralash) {
      case 'ball_desc':
        return (Number(b.ball) || 0) - (Number(a.ball) || 0) || vaqtA - vaqtB || sB - sA
      case 'ball_asc':
        return (Number(a.ball) || 0) - (Number(b.ball) || 0) || sB - sA
      case 'vaqt_asc':
        return vaqtA - vaqtB || (Number(b.ball) || 0) - (Number(a.ball) || 0)
      default:
        return sB - sA
    }
  })
  return nusxa
}

function javobBerilganSoniHisobla(javoblar) {
  if (!Array.isArray(javoblar)) return 0
  return javoblar.filter((j) => j !== null && j !== undefined).length
}

/**
 * `/api/admin/nazorat` yadro ishlovchisi — FAQAT `isSuperAdmin === true` bo'lganda
 * ro'yxat, tafsilot, statistika va CSV ni qaytaradi; oddiy adminlarga ham `403` beradi.
 */
export async function nazoratAdminGetBajar(request, { authTekshir, db, env = process.env }) {
  const { authenticated, isSuperAdmin } = await authTekshir()
  if (!authenticated) {
    return Response.json(
      { error: 'Hisobga kiring.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (!isSuperAdmin) {
    return Response.json(
      { error: 'Bu bo‘limga faqat superadmin kira oladi.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const params = new URL(request.url).searchParams
  const bank = nazoratBankiniOqi()
  const {
    otishMin,
    kunlikUrinish,
    ipKunlikUrinish,
    vaqtLimitiDaqiqa,
    vaqtLimitiSoniya,
    tgHavola,
    kirishKodiSozlangan,
  } = nazoratSozlamalari(env, bank.savollar.length)
  const faolChegara = new Date(Date.now() - (vaqtLimitiSoniya + VAQT_GRACE_SONIYA) * 1000)

  const id = params.get('id')?.trim()
  if (id) {
    const urinish = await db.nazoratUrinish.findFirst({
      where: { id, nazoratSlug: NAZORAT_SLUG },
    })
    if (!urinish) {
      return Response.json(
        { error: 'Urinish topilmadi.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return Response.json(
      {
        urinish: {
          id: urinish.id,
          ism: urinish.ism,
          familiya: urinish.familiya,
          ball: urinish.ball,
          jamiSavollar: urinish.jamiSavollar,
          foiz: urinish.foiz,
          otdi: urinish.otdi,
          holat: urinish.holat,
          sarflanganSoniya: urinish.sarflanganSoniya,
          boshlanganVaqt: urinish.boshlanganVaqt,
          yakunlanganVaqt: urinish.yakunlanganVaqt,
        },
        savollar: nazoratTafsilotiniTuz({
          bankSavollar: bank.savollar,
          savolTartibi: urinish.savolTartibi,
          variantTartibi: urinish.variantTartibi,
          javoblar: urinish.javoblar,
        }),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const holat = params.get('holat') || 'barchasi'
  const saralash = params.get('saralash') || 'yangi'
  const noyob = params.get('noyob') === '1' && holat !== 'jarayonda'

  const where = filtrShartiniYasa(params)

  if (params.get('format') === 'csv') {
    let eksportQatorlar
    if (noyob) {
      const asosWhere = filtrShartiniYasa(params, 'barchasi')
      const barchasi = await db.nazoratUrinish.findMany({
        where: asosWhere,
        select: {
          id: true,
          ism: true,
          familiya: true,
          ismKaliti: true,
          ball: true,
          jamiSavollar: true,
          foiz: true,
          otdi: true,
          holat: true,
          sarflanganSoniya: true,
          boshlanganVaqt: true,
          yakunlanganVaqt: true,
        },
      })
      let guruhlangan = noyobUrinishlarniOl(barchasi)
      if (holat === 'otgan') guruhlangan = guruhlangan.filter((u) => u.otdi)
      else if (holat === 'otmagan') guruhlangan = guruhlangan.filter((u) => !u.otdi)
      eksportQatorlar = qatorlarniSarala(guruhlangan, saralash)
    } else {
      eksportQatorlar = await db.nazoratUrinish.findMany({
        where,
        orderBy: saralashTartibi(saralash, holat),
        select: {
          id: true,
          ism: true,
          familiya: true,
          ball: true,
          jamiSavollar: true,
          foiz: true,
          otdi: true,
          holat: true,
          sarflanganSoniya: true,
          boshlanganVaqt: true,
          yakunlanganVaqt: true,
        },
      })
    }

    const csvMatn = nazoratCsvYasa(eksportQatorlar)
    return new Response(csvMatn, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="kimyo0dan-1-chorak-natijalar.csv"',
        'Cache-Control': 'no-store',
      },
    })
  }

  const sahifa = Number.parseInt(params.get('sahifa') || '1', 10)
  if (!Number.isInteger(sahifa) || sahifa < 1 || sahifa > 100000) {
    return Response.json(
      { error: 'Sahifa raqami yaroqsiz.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const [barchaYakunlanganlar, faolUrinishlarSoni] = await Promise.all([
    db.nazoratUrinish.findMany({
      where: { nazoratSlug: NAZORAT_SLUG, holat: 'yakunlandi' },
      select: {
        id: true,
        ism: true,
        familiya: true,
        ismKaliti: true,
        ball: true,
        foiz: true,
        otdi: true,
        sarflanganSoniya: true,
        boshlanganVaqt: true,
        yakunlanganVaqt: true,
        savolTartibi: true,
        variantTartibi: true,
        javoblar: true,
      },
    }),
    db.nazoratUrinish.count({
      where: {
        nazoratSlug: NAZORAT_SLUG,
        holat: 'jarayonda',
        boshlanganVaqt: { gte: faolChegara },
      },
    }),
  ])

  let jamiFiltrlangan = 0
  let qatorlar = []

  if (noyob) {
    const asosWhere = filtrShartiniYasa(params, 'barchasi')
    const mosYozuvlar = await db.nazoratUrinish.findMany({
      where: asosWhere,
      select: {
        id: true,
        ism: true,
        familiya: true,
        ismKaliti: true,
        ball: true,
        jamiSavollar: true,
        foiz: true,
        otdi: true,
        holat: true,
        sarflanganSoniya: true,
        boshlanganVaqt: true,
        yakunlanganVaqt: true,
      },
    })
    let guruhlangan = noyobUrinishlarniOl(mosYozuvlar)
    if (holat === 'otgan') guruhlangan = guruhlangan.filter((u) => u.otdi)
    else if (holat === 'otmagan') guruhlangan = guruhlangan.filter((u) => !u.otdi)
    const saralangan = qatorlarniSarala(guruhlangan, saralash)
    jamiFiltrlangan = saralangan.length
    const bosh = (sahifa - 1) * ADMIN_SAHIFA_HAJMI
    qatorlar = saralangan.slice(bosh, bosh + ADMIN_SAHIFA_HAJMI)
  } else {
    const [jami, xomQatorlar] = await Promise.all([
      db.nazoratUrinish.count({ where }),
      db.nazoratUrinish.findMany({
        where,
        orderBy: saralashTartibi(saralash, holat),
        skip: (sahifa - 1) * ADMIN_SAHIFA_HAJMI,
        take: ADMIN_SAHIFA_HAJMI,
        select: {
          id: true,
          ism: true,
          familiya: true,
          ball: true,
          jamiSavollar: true,
          foiz: true,
          otdi: true,
          holat: true,
          sarflanganSoniya: true,
          boshlanganVaqt: true,
          yakunlanganVaqt: true,
          ...(holat === 'jarayonda' ? { javoblar: true } : {}),
        },
      }),
    ])
    jamiFiltrlangan = jami
    qatorlar =
      holat === 'jarayonda'
        ? xomQatorlar.map(({ javoblar, ...q }) => ({
            ...q,
            javobBerilganSoni: javobBerilganSoniHisobla(javoblar),
            muddatiOtdi: new Date(q.boshlanganVaqt).getTime() < faolChegara.getTime(),
          }))
        : xomQatorlar
  }

  const statistika = nazoratStatistikasiniHisobla(
    barchaYakunlanganlar,
    bank.savollar,
    faolUrinishlarSoni,
    otishMin,
  )

  const otganlarRoyxati = noyobUrinishlarniOl(barchaYakunlanganlar.filter((u) => u.otdi))
    .map((u) => ({
      ism: u.ism,
      familiya: u.familiya,
      ball: u.ball ?? 0,
      foiz: u.foiz ?? 0,
    }))
    .sort((a, b) => a.ism.localeCompare(b.ism, 'uz') || a.familiya.localeCompare(b.familiya, 'uz'))

  return Response.json(
    {
      sozlamalar: {
        otishMin,
        jamiSavollar: bank.savollar.length,
        vaqtLimitiDaqiqa,
        kunlikUrinish,
        ipKunlikUrinish,
        tgSozlangan: Boolean(tgHavola),
        kirishKodiSozlangan,
      },
      statistika,
      otganlarRoyxati,
      sahifa,
      hajm: ADMIN_SAHIFA_HAJMI,
      jamiFiltrlangan,
      sahifalar: Math.max(1, Math.ceil(jamiFiltrlangan / ADMIN_SAHIFA_HAJMI)),
      urinishlar: qatorlar,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

/**
 * `/api/admin/nazorat` DELETE — bitta urinishni (`?id=...`) yoki barchasini (`?hammasi=1` + `{ tasdiq: 'TOZALASH' }`) o'chiradi.
 * Faqat `isSuperAdmin === true` ruxsat etiladi.
 */
export async function nazoratAdminDeleteBajar(request, { authTekshir, db }) {
  const { authenticated, isSuperAdmin } = await authTekshir()
  if (!authenticated) {
    return Response.json(
      { error: 'Hisobga kiring.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (!isSuperAdmin) {
    return Response.json(
      { error: 'Bu amalni faqat superadmin bajara oladi.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const params = new URL(request.url).searchParams
  const id = params.get('id')?.trim()
  const hammasi = params.get('hammasi') === '1'

  if (id) {
    const res = await db.nazoratUrinish.deleteMany({
      where: { id, nazoratSlug: NAZORAT_SLUG },
    })
    if (!res || res.count === 0) {
      return Response.json(
        { error: 'Urinish topilmadi.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    return Response.json({ ochirildi: res.count }, { headers: { 'Cache-Control': 'no-store' } })
  }

  if (hammasi) {
    const tana = await request.json().catch(() => null)
    if (tana?.tasdiq !== 'TOZALASH') {
      return Response.json(
        { error: 'Tasdiqlash so‘zi noto‘g‘ri.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const res = await db.nazoratUrinish.deleteMany({
      where: { nazoratSlug: NAZORAT_SLUG },
    })
    return Response.json(
      { ochirildi: res?.count ?? 0 },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  return Response.json(
    { error: 'O‘chirish parametri ko‘rsatilmadi.' },
    { status: 400, headers: { 'Cache-Control': 'no-store' } },
  )
}

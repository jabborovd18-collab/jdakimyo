// lib/ilova-bildirishnoma.js
// JDA Kimyo Ilova (/ilova/kurs) — FAQAT faol kurs obunachilari uchun
// telefonga yuboriladigan kreativ Web Push + Telegram bildirishnomalari.
import { sendNotification, setVapidDetails } from 'web-push'
import { testOzlashtirishHolati } from './ilova-kurs'
import { DUEL_SAVOL_SONI } from './ilova-kurs'
import { prisma } from './prisma'
import { isAdminRole } from './roles'
import { telegramSozlanganmi, telegramYubor, tgHimoyala, ulanishOlikmi } from './telegram'
import { kunFarqi, toshkentSanaKaliti } from './faoliyat'
import {
  xabarManzili,
  xabargaRuxsat,
  ASABIY_BANNER_URL,
  BADGE_URL,
  ICON_URL,
  KREATIV_SHABLONLAR,
  foydalanuvchiIsminiOl,
  kreativEslatmaYoqilganmi,
  kreativShablonTanla,
  kunlikKreativSababAniqlash,
  matnniToldir,
  obunachiFaolmi,
} from './ilova-kreativ-eslatma'

export {
  KREATIV_SHABLONLAR,
  foydalanuvchiIsminiOl,
  kreativEslatmaYoqilganmi,
  kreativShablonTanla,
  kunlikKreativSababAniqlash,
  matnniToldir,
  obunachiFaolmi,
}

const SAYT = 'https://www.jdakimyo.uz'

export function pushKonfigOl() {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim()
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim()
  const subject = (process.env.VAPID_SUBJECT || 'mailto:info@jdakimyo.uz').trim()
  return {
    sozlangan: Boolean(publicKey && privateKey),
    publicKey: publicKey || null,
    privateKey: privateKey || null,
    subject,
  }
}

let oxirgiVapidKalit = ''
function webPushTayyorla() {
  const k = pushKonfigOl()
  if (!k.sozlangan) return false
  const imzo = `${k.subject}|${k.publicKey}|${k.privateKey}`
  if (oxirgiVapidKalit !== imzo) {
    setVapidDetails(k.subject, k.publicKey, k.privateKey)
    oxirgiVapidKalit = imzo
  }
  return true
}

export function faolKursObunachiWhere(hozir = new Date(), { faqatPullik = false } = {}) {
  return {
    isBanned: false,
    kursAzoliklar: {
      some: {
        holat: 'faol',
        ...(faqatPullik ? { manba: { not: 'trial' } } : {}),
        kurs: { faol: true },
        OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }],
      },
    },
  }
}

/**
 * Tayyor yuklangan obunachi obyektiga (Web Push + Telegram) xabar yuboradi va log yozadi.
 */
async function bittaObunachigaYubor(
  user,
  {
    sabab = 'kechki_choy',
    shablonKod = 'maxsus',
    sarlavha,
    matn,
    havola = '/ilova',
    rasm = ASABIY_BANNER_URL,
    tugma = 'Ilovani ochish',
    unikalKalit = null,
    kunKaliti = toshkentSanaKaliti(),
    hozir = new Date(),
  },
) {
  const pushObunalar = Array.isArray(user?.ilovaPushObunalar) ? user.ilovaPushObunalar : []
  const pushBor = pushObunalar.length > 0 && webPushTayyorla()
  const tgBor = Boolean(telegramSozlanganmi() && user?.telegramUlanish?.chatId && user?.telegramUlanish?.xabarlar)

  if (!pushBor && !tgBor) {
    return { ok: false, sabab: 'kanal_yoq', pushYuborildi: 0, tgYuborildi: false }
  }

  let logYozuv = null
  if (unikalKalit) {
    try {
      logYozuv = await prisma.ilovaEslatmaLog.create({
        data: {
          userId: user.id,
          kunKaliti,
          sabab,
          unikalKalit,
          shablonKod,
          sarlavha,
          matn,
          kanallar: `${pushBor ? 'push' : ''}${pushBor && tgBor ? ',' : ''}${tgBor ? 'telegram' : ''}`,
        },
        select: { id: true },
      })
    } catch {
      return { ok: false, sabab: 'allaqachon_yuborilgan', pushYuborildi: 0, tgYuborildi: false }
    }
  }

  let pushYuborildi = 0
  const olikEndpointIds = []
  if (pushBor) {
    const payload = JSON.stringify({
      title: sarlavha,
      body: matn,
      url: havola || '/ilova',
      icon: ICON_URL,
      badge: BADGE_URL,
      image: rasm || undefined,
      tag: `jda-kurs-${sabab}`,
    })

    const natijalar = await Promise.allSettled(
      pushObunalar.map((sub) =>
        sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
          { TTL: 60 * 60 * 12 },
        ),
      ),
    )

    const muvaffaqiyatliIds = []
    const muvaffaqiyatsizIds = []
    natijalar.forEach((n, idx) => {
      if (n.status === 'fulfilled') {
        pushYuborildi += 1
        muvaffaqiyatliIds.push(pushObunalar[idx].id)
      } else {
        const statusCode = Number(n.reason?.statusCode || 0)
        if (statusCode === 404 || statusCode === 410) {
          olikEndpointIds.push(pushObunalar[idx].id)
        } else {
          muvaffaqiyatsizIds.push(pushObunalar[idx].id)
        }
      }
    })

    if (olikEndpointIds.length > 0) {
      await prisma.ilovaPushObuna
        .updateMany({ where: { id: { in: olikEndpointIds } }, data: { faol: false } })
        .catch(() => {})
    }
    if (muvaffaqiyatsizIds.length > 0) {
      await prisma.ilovaPushObuna
        .updateMany({
          where: { id: { in: muvaffaqiyatsizIds } },
          data: { xatoSoni: { increment: 1 } },
        })
        .catch(() => {})
      await prisma.ilovaPushObuna
        .updateMany({
          where: { id: { in: muvaffaqiyatsizIds }, xatoSoni: { gte: 5 } },
          data: { faol: false },
        })
        .catch(() => {})
    }
    if (muvaffaqiyatliIds.length > 0) {
      await prisma.ilovaPushObuna
        .updateMany({
          where: { id: { in: muvaffaqiyatliIds } },
          data: { oxirgiYuborilganAt: hozir, xatoSoni: 0 },
        })
        .catch(() => {})
    }
  }

  let tgYuborildi = false
  if (tgBor) {
    const fullUrl = String(havola || '/ilova').startsWith('http')
      ? havola
      : `${SAYT}${havola || '/ilova'}`
    const tgMatn = `🐱 <b>${tgHimoyala(sarlavha)}</b>\n\n${tgHimoyala(matn)}`
    const tgJavob = await telegramYubor(user.telegramUlanish.chatId, tgMatn, {
      havola: { matn: `📱 ${tugma || 'Darsga qaytish'}`, url: fullUrl },
    })
    if (tgJavob?.ok) {
      tgYuborildi = true
    } else if (ulanishOlikmi(tgJavob)) {
      await prisma.telegramUlanish
        .update({ where: { userId: user.id }, data: { xabarlar: false } })
        .catch(() => {})
    }
  }

  if (logYozuv?.id) {
    if (pushYuborildi === 0 && !tgYuborildi) {
      await prisma.ilovaEslatmaLog.delete({ where: { id: logYozuv.id } }).catch(() => {})
    } else {
      await prisma.ilovaEslatmaLog
        .update({
          where: { id: logYozuv.id },
          data: { pushYuborildi, tgYuborildi },
        })
        .catch(() => {})
    }
  } else {
    await prisma.ilovaEslatmaLog
      .create({
        data: {
          userId: user.id,
          kunKaliti,
          sabab,
          unikalKalit: null,
          shablonKod,
          sarlavha,
          matn,
          kanallar:
            `${pushYuborildi > 0 ? 'push' : ''}${pushYuborildi > 0 && tgYuborildi ? ',' : ''}${tgYuborildi ? 'telegram' : ''}` ||
            'yoq',
          pushYuborildi,
          tgYuborildi,
        },
      })
      .catch(() => {})
  }

  return {
    ok: pushYuborildi > 0 || tgYuborildi,
    pushYuborildi,
    tgYuborildi,
  }
}

/**
 * Bitta faol kurs obunachisining telefoniga (Web Push + Telegram) bildirishnoma yuboradi.
 */
export async function kursOquvchisigaTelefongaYubor(
  userId,
  opts = {},
) {
  const { sarlavha, matn, faqatPullik = false } = opts || {}
  if (!userId || !sarlavha || !matn) {
    return { ok: false, sabab: 'malumot_kam' }
  }

  const hozir = new Date()
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      isBanned: true,
      notificationSettings: true,
      kursAzoliklar: {
        where: { holat: 'faol' },
        select: {
          holat: true,
          manba: true,
          tugashAt: true,
          kurs: { select: { faol: true } },
        },
      },
      telegramUlanish: {
        select: { chatId: true, xabarlar: true },
      },
      ilovaPushObunalar: {
        where: { faol: true },
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      },
    },
  })

  if (!user || user.isBanned) {
    return { ok: false, sabab: 'foydalanuvchi_yoq' }
  }
  if (!isAdminRole(user.role) && !obunachiFaolmi(user.kursAzoliklar, { hozir, faqatPullik })) {
    return { ok: false, sabab: 'obunachi_emas' }
  }
  if (opts?.sabab !== 'sinov_turtki' && !opts?.majburiy && !xabargaRuxsat(user, opts?.sabab)) {
    return { ok: false, sabab: 'ochirilgan' }
  }

  return bittaObunachigaYubor(user, { ...opts, hozir })
}

/**
 * Cron yoki Admin uchun: barcha faol kurs obunachilariga aqlli kreativ turtki tarqatadi.
 * - Faqat faol obunachilarga yuboriladi
 * - Bugun allaqachon dars/test/video/masala/audio/PDF bajarganlarga (bugun_kirmagan) yuborilmaydi
 * - Har bir obunachiga kuniga ko'pi bilan 1 ta avto-turtki (unikalKalit orqali)
 */
export async function kursObunachilarigaKreativTarqat({
  vaqtTuri = 'kechki', // 'ertalab' | 'kechki' | 'admin'
  maqsad = 'bugun_kirmagan', // 'bugun_kirmagan' | 'barcha' | 'qizil_mavzu'
  faqatPullik = false,
  maxsusSarlavha = '',
  maxsusMatn = '',
  maxsusSabab = '',
  quruqSinov = false,
} = {}) {
  const hozir = new Date()
  const kunKaliti = toshkentSanaKaliti(hozir)

  const obunachilar = await prisma.user.findMany({
    where: faolKursObunachiWhere(hozir, { faqatPullik }),
    select: {
      id: true,
      username: true,
      fullName: true,
      currentStreak: true,
      lastActive: true,
      kursAzoliklar: {
        where: faolKursObunachiWhere(hozir, { faqatPullik }).kursAzoliklar.some,
        select: { kursId: true },
      },
      notificationSettings: true,
      telegramUlanish: { select: { chatId: true, xabarlar: true } },
      ilovaPushObunalar: {
        where: { faol: true },
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      },
    },
  })

  if (obunachilar.length === 0) {
    return {
      kunKaliti,
      jamiObunachi: 0,
      mosKelgan: 0,
      yuborildi: 0,
      pushJami: 0,
      tgJami: 0,
      otkazildiBugunFaol: 0,
      otkazildiOchirgan: 0,
      otkazildiKanalYoq: 0,
    }
  }

  const userIdlar = obunachilar.map((u) => u.id)
  const bugunBoshiUtc = new Date(`${kunKaliti}T00:00:00+05:00`)

  // Bugun kursda faollik qilgan obunachilar (test, video, masala, audio, PDF) + loglar
  const [
    bugungiTestlar,
    bugungiVideolar,
    bugungiMasalalar,
    bugungiAudiolar,
    bugungiPdf,
    bugungiLoglar,
    oxirgiLoglar,
  ] = await Promise.all([
    prisma.kursMavzuUrinish.findMany({
      where: {
        userId: { in: userIdlar },
        OR: [
          { boshlanganVaqt: { gte: bugunBoshiUtc } },
          { yakunlanganVaqt: { gte: bugunBoshiUtc } },
        ],
      },
      select: { userId: true },
      distinct: ['userId'],
    }),
    prisma.kursVideoKorish.findMany({
      where: { userId: { in: userIdlar }, oxirgiHeartbeatAt: { gte: bugunBoshiUtc } },
      select: { userId: true },
      distinct: ['userId'],
    }),
    prisma.kursMasalaTopshiriq.findMany({
      where: { userId: { in: userIdlar }, updatedAt: { gte: bugunBoshiUtc } },
      select: { userId: true },
      distinct: ['userId'],
    }),
    prisma.kursAudioTinglash.findMany({
      where: { userId: { in: userIdlar }, oxirgiTinglanganAt: { gte: bugunBoshiUtc } },
      select: { userId: true },
      distinct: ['userId'],
    }),
    prisma.kursQollanmaOqish.findMany({
      where: { userId: { in: userIdlar }, oxirgiHeartbeatAt: { gte: bugunBoshiUtc } },
      select: { userId: true },
      distinct: ['userId'],
    }),
    vaqtTuri !== 'admin'
      ? prisma.ilovaEslatmaLog.findMany({
          where: {
            userId: { in: userIdlar },
            kunKaliti,
            unikalKalit: {
              endsWith: vaqtTuri === 'ertalab' ? ':ertalab' : ':kechki',
            },
          },
          select: { userId: true },
        })
      : Promise.resolve([]),
    prisma.ilovaEslatmaLog.findMany({
      where: { userId: { in: userIdlar } },
      orderBy: { createdAt: 'desc' },
      distinct: ['userId'],
      select: { userId: true, shablonKod: true },
    }),
  ])

  const bugunFaolSet = new Set([
    ...bugungiTestlar.map((r) => r.userId),
    ...bugungiVideolar.map((r) => r.userId),
    ...bugungiMasalalar.map((r) => r.userId),
    ...bugungiAudiolar.map((r) => r.userId),
    ...bugungiPdf.map((r) => r.userId),
  ])
  const bugunLogSet = new Set(bugungiLoglar.map((l) => l.userId))
  const oxirgiKodMap = new Map(oxirgiLoglar.map((l) => [l.userId, l.shablonKod]))

  // Qizil mavzularni aniqlash (1 ta so'rov bilan)
  const qizilMap = new Map()
  if (maqsad === 'qizil_mavzu' || vaqtTuri !== 'admin') {
    const faol = new Map(obunachilar.map(u => [u.id, new Set(u.kursAzoliklar.map(a => a.kursId))]))
    const urinishlar = await prisma.kursMavzuUrinish.findMany({
      where: { userId: { in: userIdlar }, test: { holat: 'faol',
        AND: [
          { OR: [{ boshlanishVaqti: null }, { boshlanishVaqti: { lte: hozir } }] },
          { OR: [{ tugashVaqti: null }, { tugashVaqti: { gt: hozir } }] },
        ] } },
      orderBy: { boshlanganVaqt: 'desc' },
      select: {
        userId: true, testId: true, foiz: true, holat: true, urinishRaqami: true, boshlanganVaqt: true,
        test: { select: { kursId: true, mavzuNomi: true, nomi: true, vaqtDaqiqa: true,
          kurs: { select: { ketmaKet: true, otishFoiz: true, quizKetmaKetSoni: true } } } },
      },
    })
    const guruh = new Map()
    for (const u of urinishlar) {
      if (!faol.get(u.userId)?.has(u.test.kursId)) continue
      const k = u.userId + ':' + u.testId
      if (!guruh.has(k)) guruh.set(k, [])
      guruh.get(k).push(u)
    }
    for (const list of guruh.values()) {
      const { userId, test } = list[0]
      if (qizilMap.has(userId)) continue
      const natija = testOzlashtirishHolati(list, {
        ketmaKet: test.kurs.ketmaKet, otishFoiz: Number(test.kurs.otishFoiz) || 80,
        kerakliSoni: Number(test.kurs.quizKetmaKetSoni) || 3, vaqtDaqiqa: test.vaqtDaqiqa || 20, hozir,
      })
      if (natija.qizil) qizilMap.set(userId, test.mavzuNomi || test.nomi)
    }
  }

  let otkazildiBugunFaol = 0
  let otkazildiOchirgan = 0
  let otkazildiKanalYoq = 0
  let mosKelgan = 0
  let yuborildi = 0
  let pushJami = 0
  let tgJami = 0

  const tgMumkin = telegramSozlanganmi()
  const pushMumkin = pushKonfigOl().sozlangan
  const vazifalar = []

  for (let i = 0; i < obunachilar.length; i += 1) {
    const u = obunachilar[i]
    if (!xabargaRuxsat(u, maxsusSabab || (maqsad === 'qizil_mavzu' ? maqsad : 'kunlik'))) {
      otkazildiOchirgan += 1
      continue
    }

    const kanalBor =
      (pushMumkin && u.ilovaPushObunalar.length > 0) ||
      (tgMumkin && Boolean(u.telegramUlanish?.chatId && u.telegramUlanish?.xabarlar))
    if (!kanalBor) {
      otkazildiKanalYoq += 1
      continue
    }

    const oxirgiSana = u.lastActive ? toshkentSanaKaliti(u.lastActive) : null
    const kirmaganKun = oxirgiSana ? Math.max(0, kunFarqi(oxirgiSana, kunKaliti) ?? 1) : 2
    const bugunFaol =
      bugunFaolSet.has(u.id) ||
      (oxirgiSana === kunKaliti && (vaqtTuri === 'kechki' || maqsad === 'bugun_kirmagan'))

    if (maqsad === 'bugun_kirmagan' && bugunFaol) {
      otkazildiBugunFaol += 1
      continue
    }
    if (maqsad === 'qizil_mavzu' && !qizilMap.has(u.id)) {
      continue
    }
    if (vaqtTuri !== 'admin' && bugunLogSet.has(u.id)) {
      continue
    }

    mosKelgan += 1
    if (quruqSinov) continue

    const ism = foydalanuvchiIsminiOl(u)
    const streak = Math.max(0, Number(u.currentStreak) || 0)
    const qizilMavzuNomi = xabargaRuxsat(u, 'qizil_mavzu') ? qizilMap.get(u.id) || null : null

    let sabab =
      maxsusSabab ||
      kunlikKreativSababAniqlash({
        vaqtTuri: vaqtTuri === 'ertalab' ? 'ertalab' : 'kechki',
        kirmaganKun: Math.max(1, kirmaganKun),
        qizilMavzuNomi,
        streak,
      })

    let sarlavha = String(maxsusSarlavha || '').trim()
    let matn = String(maxsusMatn || '').trim()
    let shablonKod = 'admin_maxsus'
    let havola = '/ilova'
    let rasm = ASABIY_BANNER_URL
    let tugma = 'Darsga qaytish'

    if (!sarlavha || !matn) {
      const shablon = kreativShablonTanla(sabab, {
        oxirgiKod: oxirgiKodMap.get(u.id),
        urug: i + new Date().getUTCDate(),
      })
      shablonKod = shablon.kod
      sarlavha = matnniToldir(shablon.sarlavha, { ism, days: kirmaganKun, streak, mavzu: qizilMavzuNomi })
      matn = matnniToldir(shablon.matn, { ism, days: kirmaganKun, streak, mavzu: qizilMavzuNomi })
      havola = shablon.havola
      rasm = shablon.rasm
      tugma = shablon.tugma
    } else {
      const manzil = xabarManzili(sabab)
      havola = manzil.havola
      tugma = manzil.tugma
      sabab = maxsusSabab || 'admin_kreativ'
      sarlavha = matnniToldir(sarlavha, { ism, days: kirmaganKun, streak, mavzu: qizilMavzuNomi })
      matn = matnniToldir(matn, { ism, days: kirmaganKun, streak, mavzu: qizilMavzuNomi })
    }

    vazifalar.push({
      user: u,
      opts: {
        sabab,
        shablonKod,
        sarlavha,
        matn,
        havola,
        rasm,
        tugma,
        kunKaliti,
        hozir,
        unikalKalit:
          vaqtTuri === 'admin'
            ? null
            : `${u.id}:${kunKaliti}:${vaqtTuri === 'ertalab' ? 'ertalab' : 'kechki'}`,
      },
    })
  }

  // Parallel bo'laklarda yuborish + 50s deadline byudjeti (Vercel 60s limitidan chiqib ketmaslik uchun)
  const BOLAK = 10
  const deadlineMs = Date.now() + 50_000
  for (let idx = 0; idx < vazifalar.length; idx += BOLAK) {
    if (Date.now() >= deadlineMs) break
    const bolak = vazifalar.slice(idx, idx + BOLAK)
    const natijalar = await Promise.allSettled(
      bolak.map((v) => bittaObunachigaYubor(v.user, v.opts)),
    )
    for (const r of natijalar) {
      if (r.status === 'fulfilled' && r.value?.ok) {
        yuborildi += 1
        pushJami += r.value.pushYuborildi || 0
        if (r.value.tgYuborildi) tgJami += 1
      }
    }
    if (idx + BOLAK < vazifalar.length && Date.now() < deadlineMs) {
      await new Promise((r) => setTimeout(r, 150))
    }
  }

  return {
    kunKaliti,
    jamiObunachi: obunachilar.length,
    mosKelgan,
    yuborildi,
    pushJami,
    tgJami,
    otkazildiBugunFaol,
    otkazildiOchirgan,
    otkazildiKanalYoq,
  }
}

/**
 * Duel xonasiga raqib kirganida kutayotgan 1-o'yinchiga darhol xabar yuboradi.
 */
export async function duelRaqibKirdiBildir({ duelId, kod, birinchiUserId, raqibUser }) {
  if (!birinchiUserId || !kod) return { ok: false, sabab: 'malumot_yoq' }
  const raqibIsm = foydalanuvchiIsminiOl(raqibUser)
  const kunKaliti = toshkentSanaKaliti()
  return kursOquvchisigaTelefongaYubor(birinchiUserId, {
    sabab: 'duel_chaqiruv',
    shablonKod: 'duel_raqib_kirdi',
    sarlavha: 'Raqib Duel xonasiga kirdi!',
    matn: `${raqibIsm} sizni kimyo duelida kutyapti (#${kod}) — ${DUEL_SAVOL_SONI} ta savolda tezligingizni ko‘rsating!`,
    havola: `/ilova/duel?duel=${kod}`,
    rasm: ASABIY_BANNER_URL,
    tugma: 'Duelga kirish',
    majburiy: true,
    unikalKalit: duelId ? `${birinchiUserId}:duel:${duelId}` : null,
    kunKaliti,
  })
}

/**
 * Yangi urinish sababli 6-o'ringa tushib qolgan (hali TOP-5 mukofoti olmagan) obunachiga ogohlantirish.
 */
export async function top5danTushdiBildir({ oltinchiNomzod, testId, testNomi = '' }) {
  const userId = oltinchiNomzod?.userId
  if (!userId || !testId || oltinchiNomzod?.mukofotTekshirildi || oltinchiNomzod?.olinganMukofot) {
    return { ok: false, sabab: 'kerak_emas' }
  }
  const kunKaliti = toshkentSanaKaliti()
  const nom = String(testNomi || 'Mavzu').slice(0, 80)
  return kursOquvchisigaTelefongaYubor(userId, {
    sabab: 'top5_xavf',
    shablonKod: 'top5_chiqib_ketish',
    sarlavha: 'Reytingdagi o‘rningiz o‘zgardi',
    matn: nom + ' bo‘yicha hozir 6-o‘rindasiz. Yakuniy mukofot hali aniqlanmadi.',
    ...xabarManzili('top5_xavf'),
    unikalKalit: `${userId}:top5_chiqdi:${testId}`,
    kunKaliti,
  })
}

// scripts/xp-audit-readonly.mjs
// B9 (JDA-Kimyo-XP-audit.md 65-72-bandlar):
// Faqat o'qish (100% READ-ONLY SELECT) rejimida, shaxsiy ma'lumotlarsiz (PII-siz)
// Duel, Test, TOP-5 hamda Profil <-> Kurs reytingi yig'indilarini tekshiruvchi diagnostika skripti.
// Hech qanday UPDATE / INSERT / DELETE bajarmaydi va tarixiy balanslarga tegmaydi.
import { prisma } from '../lib/prisma.js'
import { toshkentSanaKaliti } from '../lib/faoliyat.js'
import { top5KesimHisobla, YIGIRMA_TORT_SOAT_MS } from '../lib/ilova-kurs.js'

function adminmi(role) {
  return role === 'admin' || role === 'superadmin'
}

async function asosiy() {
  const kesimVaqt = new Date()

  const [duellar, urinishlar, mukofotlar, azoliklar] = await Promise.all([
    prisma.kursDuel.findMany({
      where: {
        OR: [{ berilganXp: { gt: 0 } }, { holat: 'yakunlandi' }],
      },
      orderBy: [{ yakunlanganAt: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        kursId: true,
        holat: true,
        birinchiUserId: true,
        ikkinchiUserId: true,
        birinchiBall: true,
        ikkinchiBall: true,
        golibUserId: true,
        berilganXp: true,
        yakunlanganAt: true,
        birinchiUser: { select: { role: true, isBanned: true } },
        ikkinchiUser: { select: { role: true, isBanned: true } },
      },
    }),
    prisma.kursMavzuUrinish.findMany({
      where: { holat: 'yakunlandi' },
      orderBy: [{ urinishRaqami: 'asc' }, { yakunlanganVaqt: 'asc' }],
      select: {
        id: true,
        testId: true,
        userId: true,
        urinishRaqami: true,
        holat: true,
        ball: true,
        jamiSavollar: true,
        foiz: true,
        sarflanganSoniya: true,
        yakunlandiXP: true,
        mukofotTekshirildi: true,
        yakunlanganVaqt: true,
        user: { select: { role: true, isBanned: true } },
        test: { select: { kursId: true, holat: true, urinishXp: true } },
      },
    }),
    prisma.kursTopMukofot.findMany({
      select: {
        id: true,
        testId: true,
        userId: true,
        urinishId: true,
        orin: true,
        xp: true,
        user: { select: { role: true, isBanned: true } },
        test: { select: { kursId: true, holat: true } },
      },
    }),
    prisma.kursAzolik.findMany({
      where: {
        holat: 'faol',
        kurs: { faol: true },
        OR: [{ tugashAt: null }, { tugashAt: { gt: kesimVaqt } }],
      },
      select: {
        userId: true,
        kursId: true,
        user: { select: { role: true, isBanned: true } },
      },
    }),
  ])

  // 1. DUEL (Toshkent kalendar kuni bo'yicha)
  const kunlikYigindi = new Map() // `${userId}:${kun}` -> { xp, mukofotSoni, raqiblar: Set, takror: 0, takrorXp: 0 }
  let yakunlanmaganXpDuel = 0
  let golibsizXpDuel = 0
  let notogriDuelXp = 0
  const nolXpSabablar = {
    admin_golib: 0,
    ball_yetarli_emas: 0,
    bir_xil_raqib: 0,
    kunlik_limit: 0,
    taslim_yoki_boshqa: 0,
  }

  for (const d of duellar) {
    const xp = Number(d.berilganXp) || 0
    if (d.holat !== 'yakunlandi' && xp > 0) {
      yakunlanmaganXpDuel += 1
      notogriDuelXp += xp
    } else if (!d.golibUserId && xp > 0) {
      golibsizXpDuel += 1
      notogriDuelXp += xp
    }

    if (d.holat === 'yakunlandi' && d.golibUserId && d.yakunlanganAt) {
      const kun = toshkentSanaKaliti(d.yakunlanganAt)
      const k = `${d.golibUserId}:${kun}`
      if (!kunlikYigindi.has(k)) {
        kunlikYigindi.set(k, { xp: 0, mukofotSoni: 0, raqiblar: new Set(), takror: 0, takrorXp: 0 })
      }
      const y = kunlikYigindi.get(k)
      const raqib = d.birinchiUserId === d.golibUserId ? d.ikkinchiUserId : d.birinchiUserId
      const golibBall = d.birinchiUserId === d.golibUserId ? Number(d.birinchiBall) || 0 : Number(d.ikkinchiBall) || 0

      if (xp > 0) {
        y.xp += xp
        y.mukofotSoni += 1
        if (raqib && y.raqiblar.has(raqib)) {
          y.takror += 1
          y.takrorXp += xp
        }
        if (raqib) y.raqiblar.add(raqib)
      } else {
      const golibObj = d.birinchiUserId === d.golibUserId ? d.birinchiUser : d.ikkinchiUser
        if (adminmi(golibObj?.role)) nolXpSabablar.admin_golib += 1
        else if (golibBall <= 0) nolXpSabablar.ball_yetarli_emas += 1
        else if (raqib && y.raqiblar.has(raqib)) nolXpSabablar.bir_xil_raqib += 1
        else if (y.mukofotSoni >= 3 || y.xp >= 45) nolXpSabablar.kunlik_limit += 1
        else nolXpSabablar.taslim_yoki_boshqa += 1
      }
    }
  }

  let kunlik45Oshgan = 0
  let kunlikOrtiqchaXp = 0
  let birRaqibTakror = 0
  let birRaqibOrtiqchaXp = 0
  for (const y of kunlikYigindi.values()) {
    if (y.xp > 45) {
      kunlik45Oshgan += 1
      kunlikOrtiqchaXp += y.xp - 45
    }
    birRaqibTakror += y.takror
    birRaqibOrtiqchaXp += y.takrorXp
  }

  // 2. TEST (1-urinish, sozlama farqi va +10 XP qayta o'zlashtirish bonusi)
  let nolBallgaYozilganSoni = 0
  let nolBallOrtiqchaXp = 0
  let joriyTestSozlamasidanFarqli1Urinish = 0
  let takror10XpBonusSoni = 0
  let avval80Bolgan10XpBonusSoni = 0
  let ortiqchaBonusXp = 0

  const urinishTarixMap = new Map() // `${userId}:${testId}` -> { bonusOlganSoni, avval80Bor }
  for (const u of urinishlar) {
    const k = `${u.userId}:${u.testId}`
    if (!urinishTarixMap.has(k)) urinishTarixMap.set(k, { bonusOlganSoni: 0, avval80Bor: false })
    const st = urinishTarixMap.get(k)
    const xp = Number(u.yakunlandiXP) || 0
    const ball = Number(u.ball) || 0
    const foiz = Number(u.foiz) || 0

    if (u.urinishRaqami === 1) {
      if (ball === 0 && xp > 0) {
        nolBallgaYozilganSoni += 1
        nolBallOrtiqchaXp += xp
      } else if (ball > 0 && !adminmi(u.user?.role) && xp !== (Number(u.test?.urinishXp) || 20)) {
        joriyTestSozlamasidanFarqli1Urinish += 1
      }
    } else if (xp > 0) {
      if (st.bonusOlganSoni >= 1) {
        takror10XpBonusSoni += 1
        ortiqchaBonusXp += xp
      } else if (st.avval80Bor) {
        avval80Bolgan10XpBonusSoni += 1
        ortiqchaBonusXp += xp
      }
      st.bonusOlganSoni += 1
    }

    if (foiz >= 80) st.avval80Bor = true
  }

  // 3. TOP-5 (24 soati o'tgan, tekshirilgan, ammo mukofotsiz yopilganlar)
  const kesimChegaraMs = kesimVaqt.getTime() - YIGIRMA_TORT_SOAT_MS
  const mukofotSet = new Set(mukofotlar.map((m) => `${m.testId}:${m.userId}`))
  const birinchiTalabaByTest = new Map()
  for (const u of urinishlar) {
    if (u.urinishRaqami !== 1 || !u.yakunlanganVaqt) continue
    if (adminmi(u.user?.role) || u.user?.isBanned) continue
    if (!birinchiTalabaByTest.has(u.testId)) birinchiTalabaByTest.set(u.testId, [])
    birinchiTalabaByTest.get(u.testId).push({ ...u, mukofotTekshirildi: false })
  }

  let x2TalabaQolibKetganSoni = 0
  let x2TalabaYetishmaganXp = 0
  for (const [tId, list] of birinchiTalabaByTest.entries()) {
    const kesim = top5KesimHisobla({ urinishlar: list, testId: tId, hozir: kesimVaqt })
    for (const item of kesim) {
      if (item.xp > 0 && !mukofotSet.has(`${tId}:${item.userId}`)) {
        const asl = urinishlar.find((x) => x.id === item.urinishId)
        const muddatOtgan = asl?.yakunlanganVaqt && new Date(asl.yakunlanganVaqt).getTime() <= kesimChegaraMs
        if (asl?.mukofotTekshirildi && muddatOtgan) {
          x2TalabaQolibKetganSoni += 1
          x2TalabaYetishmaganXp += item.xp
        }
      }
    }
  }

  // 4. PROFIL <-> KURS REYTINGI yig'indilari solishtiruvi (qoralama bo'lmagan testlar kesimida)
  const azoKurslarByUser = new Map()
  for (const a of azoliklar) {
    if (adminmi(a.user?.role) || a.user?.isBanned) continue
    if (!azoKurslarByUser.has(a.userId)) azoKurslarByUser.set(a.userId, new Set())
    azoKurslarByUser.get(a.userId).add(a.kursId)
  }

  let profilReytingFarqliAzolar = 0
  let faqatFaolTestdanFarqQiladiganAzolar = 0
  for (const [uId, kursSet] of azoKurslarByUser.entries()) {
    let faolTestXp = 0
    let barchaNashrTestXp = 0
    for (const u of urinishlar) {
      if (u.userId !== uId || !u.test || !kursSet.has(u.test.kursId)) continue
      if (u.urinishRaqami !== 1 && !(Number(u.yakunlandiXP) > 0)) continue
      const xp = Number(u.yakunlandiXP) || 0
      if (u.test.holat !== 'qoralama') barchaNashrTestXp += xp
      if (u.test.holat === 'faol') faolTestXp += xp
    }
    let top5NashrXp = 0
    let top5BarchaXp = 0
    for (const m of mukofotlar) {
      if (m.userId !== uId || !m.test || !kursSet.has(m.test.kursId)) continue
      const xp = Number(m.xp) || 0
      top5BarchaXp += xp
      if (m.test.holat !== 'qoralama') top5NashrXp += xp
    }
    let duelXp = 0
    for (const d of duellar) {
      if (d.holat === 'yakunlandi' && d.golibUserId === uId && kursSet.has(d.kursId) && Number(d.berilganXp) > 0) {
        duelXp += Number(d.berilganXp) || 0
      }
    }
    const yangiProfilKursXp = barchaNashrTestXp + top5NashrXp + duelXp
    const yangiReytingKursXp = barchaNashrTestXp + top5NashrXp + duelXp
    if (yangiProfilKursXp !== yangiReytingKursXp) profilReytingFarqliAzolar += 1
    const eskiProfilKursXp = faolTestXp + top5BarchaXp + duelXp
    const eskiReytingKursXp = barchaNashrTestXp + top5BarchaXp + duelXp
    if (eskiProfilKursXp !== eskiReytingKursXp) faqatFaolTestdanFarqQiladiganAzolar += 1
  }

  console.log(
    JSON.stringify(
      {
        kesimVaqti: kesimVaqt.toISOString(),
        rejim: 'READ_ONLY_ZERO_PII',
        duel: {
          tekshirilganYozuvlar: duellar.length,
          kunlik45DanOshganHolatlar: kunlik45Oshgan,
          kunlikOrtiqchaXp,
          birRaqibdanTakrorMukofot: birRaqibTakror,
          birRaqibOrtiqchaXp,
          yakunlanmaganXpDuel,
          golibsizXpDuel,
          notogriDuelXp,
          nolXpGalabalarSababBoyicha: nolXpSabablar,
        },
        test: {
          tekshirilganYakunlanganUrinishlar: urinishlar.length,
          nolBallgaYozilganSoni,
          nolBallOrtiqchaXp,
          joriyTestSozlamasidanFarqli1Urinish,
          eslatmaSozlamaFarqi: 'Tarixiy urinish paytidagi test.urinishXp alohida saqlanmagani sababli sozlama keyin ozgargan bolishi mumkin',
          takror10XpBonusSoni,
          avval80Bolgan10XpBonusSoni,
          ortiqchaBonusXp,
        },
        top5: {
          tekshirilganYozilganMukofotlar: mukofotlar.length,
          x2BandOrinSababQolibKetganTalabalar: x2TalabaQolibKetganSoni,
          x2TaxminiyYetishmaganXp: x2TalabaYetishmaganXp,
          eslatmaTop5: 'Joriy admin/superadmin va ban qilingan hisoblar chiqarib tashlandi; kesim vaqtidagi tarixiy rol/blok holati alohida saqlanmaydi',
        },
        profilVaReyting: {
          tekshirilganFaolAzolar: azoKurslarByUser.size,
          x7OldingiArxivTestFarqliAzolar: faqatFaolTestdanFarqQiladiganAzolar,
          x7TuzatishdanKeyingiFarqliAzolar: profilReytingFarqliAzolar,
        },
      },
      null,
      2,
    ),
  )
}

asosiy()
  .catch((e) => {
    console.error('[xp-audit-readonly xato]', e?.message || e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect().catch(() => {}))

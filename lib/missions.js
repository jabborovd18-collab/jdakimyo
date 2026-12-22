// lib/missions.js
import { prisma } from './prisma'
import { trackActivity } from './streak'
import { toshkentKunOraligi, toshkentUtcKun } from './faoliyat'
import { MISSIYA_TURLARI } from './missions-turlari.js'

/**
 * Missiya uchun beriladigan tanga.
 *
 * XP ga bog'lab qo'yamiz, shunda yangi missiya qo'shilganda tanga miqdorini
 * alohida o'ylash shart emas: qiyinroq missiya ko'proq XP beradi, demak
 * ko'proq tanga ham beradi.
 */
function tangaMiqdori(xpReward) {
  const xp = Number(xpReward) || 0
  return Math.max(1, Math.round(xp / 2))
}

/** Barcha kunlik missiyani bajarganga beriladigan qo'shimcha tanga */
const HAMMASI_BONUS_TANGA = 15

/** Har kuni beriladigan missiyalar soni */
export const KUNLIK_SONI = 3

/**
 * Missiya hovuzi — YAGONA ro'yxat.
 *
 * Avval bu ro'yxat ikki joyda edi (cron yaratadi, /api/missions/daily
 * ko'rsatadi) va missiya qaysi yo'l bilan yaratilganiga qarab har xil
 * bo'lib qolishi mumkin edi.
 *
 * HAR BIR MISSIYADA `tekshir` BOR. Avval bajarilganlikni hech kim
 * tekshirmasdi: `/api/missions/complete` shunchaki missiya id sini olib
 * mukofot berardi va kodda "keyinroq qo'shish mumkin" degan izoh turardi.
 * Ya'ni odam hech narsa qilmasdan tugmani bosib tanga, XP va yulduz
 * olaverardi.
 * Endi mukofot faqat haqiqiy amaldan keyin beriladi.
 *
 * Missiyalar TAKRORLANADIGAN amallardan tanlangan: har kuni yangi do'st
 * qo'shishni talab qilib bo'lmaydi, quiz yechish yoki post yozishni esa
 * bo'ladi. Shuning uchun "do'st qo'shish" hovuzda qoldi, lekin har kuni
 * chiqmaydi.
 *
 * Video missiyasi ataylab yo'q: video ko'rish faoliyat grafigida qayd
 * etiladi, lekin kunlik missiya sifatida berilmaydi.
 */
const TEKSHIRUVLAR = {
  async quiz(userId, kunBoshi) {
    const n = await prisma.quizResult.count({
      where: { userId, completedAt: { gte: kunBoshi } },
    })
    return n > 0
  },
  async post(userId, kunBoshi) {
    // Faqat tasdiqlangan forum postlari hisoblanadi — rad etilgan yoki
    // spam post yozib kunlik mukofot olishning oldini olish uchun.
    const [profil, forum] = await Promise.all([
      prisma.profilePost.count({ where: { userId, createdAt: { gte: kunBoshi } } }),
      prisma.forumPost.count({
        where: { authorId: userId, status: 'approved', createdAt: { gte: kunBoshi } },
      }),
    ])
    return profil + forum > 0
  },
  async muhokama(userId, kunBoshi) {
    // Faqat tasdiqlangan JAVOB (parentId bor) — yangi mavzu 'post' missiyasiga tegishli
    const n = await prisma.forumPost.count({
      where: {
        authorId: userId,
        parentId: { not: null },
        status: 'approved',
        createdAt: { gte: kunBoshi },
      },
    })
    return n > 0
  },
  async friend(userId, kunBoshi) {
    const n = await prisma.friendRequest.count({
      where: { senderId: userId, createdAt: { gte: kunBoshi } },
    })
    return n > 0
  },
}

export const MISSIYA_HOVUZI = MISSIYA_TURLARI.map((m) => ({
  ...m,
  tekshir: TEKSHIRUVLAR[m.type],
}))

/**
 * Berilgan kun uchun uchta missiya tanlaydi.
 *
 * Tanlov TASODIFIY EMAS, sanadan kelib chiqadi: cron va sahifa bir-biridan
 * mustaqil chaqirilsa ham bir xil uchlikni beradi. Tasodifiy bo'lsa,
 * cron bir uchlikni yozib, sahifa boshqasini ko'rsatishi mumkin edi.
 *
 * Har kuni boshlanish nuqtasi bittaga suriladi — shunda missiyalar
 * aylanadi va bir xil uchlik takrorlanavermaydi.
 */
export function kunlikMissiyalar(sana = missiyaKuni()) {
  const kunRaqami = Math.floor(sana.getTime() / 86400000)
  const boshlanish = ((kunRaqami % MISSIYA_HOVUZI.length) + MISSIYA_HOVUZI.length) % MISSIYA_HOVUZI.length

  const tanlangan = []
  for (let i = 0; i < KUNLIK_SONI; i++) {
    tanlangan.push(MISSIYA_HOVUZI[(boshlanish + i) % MISSIYA_HOVUZI.length])
  }
  return tanlangan
}

/** Bazaga yoziladigan maydonlar — `tekshir` va `havola` yozilmaydi */
export function missiyaYozuvi(shablon, sana) {
  return {
    date: sana,
    type: shablon.type,
    title: shablon.title,
    description: shablon.description,
    xpReward: shablon.xpReward,
    icon: shablon.icon,
    difficulty: shablon.difficulty,
  }
}

/** Turi bo'yicha hovuzdan topadi */
export function shablonniTop(type) {
  return MISSIYA_HOVUZI.find((m) => m.type === type) || null
}

/**
 * Missiya haqiqatan bajarilganmi.
 * Hovuzda topilmagan (eski) tur uchun `true` qaytaradi — eski missiyani
 * tekshirib bo'lmagani uchun odamni jazolash noto'g'ri bo'lardi.
 */
export async function bajarildimi(userId, type, kunBoshi = null) {
  const shablon = shablonniTop(type)
  if (!shablon?.tekshir) return true
  try {
    // DateTime ustunlari (completedAt, createdAt) Toshkent 00:00 (UTC 19:00) bilan solishtirilishi shart.
    // Agar @db.Date (00:00:00Z = Toshkent 05:00) uzatilgan bo'lsa ham 5 soat orqaga (19:00Z) suramiz.
    const ref = kunBoshi instanceof Date ? kunBoshi : new Date()
    const bosh =
      kunBoshi instanceof Date &&
      ref.getUTCHours() === 0 &&
      ref.getUTCMinutes() === 0 &&
      ref.getUTCSeconds() === 0 &&
      ref.getUTCMilliseconds() === 0
        ? new Date(ref.getTime() - 5 * 60 * 60 * 1000)
        : toshkentKunOraligi(ref).boshi
    return await shablon.tekshir(userId, bosh)
  } catch (e) {
    console.error('[Missiya tekshiruvi]', type, e.message)
    // Baza javob bermasa mukofotni bermaymiz, lekin xato ham tashlamaymiz
    return false
  }
}

/**
 * Missiya kunining boshi — Toshkent (UTC+5) kalendar sanasining @db.Date qiymati.
 *
 * Toshkent yarim tuni (UTC 19:00) da cron yangi kun missiyalarini yaratadi,
 * streak/sovga/arena ham Toshkent sanasida ishlaydi.
 */
export function missiyaKuni(hozir = new Date()) {
  return toshkentUtcKun(hozir)
}

/**
 * Missiyani bajarilgan deb belgilaydi va mukofotni beradi.
 *
 * MUKOFOT MANTIG'INING YAGONA JOYI. Ikkita chaqiruvchi bor:
 *   1) completeMission()            — quiz yechilganda avtomatik
 *   2) POST /api/missions/complete  — foydalanuvchi tugmani bosganda
 *
 * Avval ikkalasida ham nusxa kod turardi va ikkalasida ham bir xil xato
 * bor edi: yulduz `todayCompletions === 3` shartida berilardi, kunlik
 * missiya esa 2 ta (cron shabloni). Ya'ni shart hech qachon bajarilmasdi
 * va tizim ishga tushganidan beri bironta ham yulduz berilmagan.
 *
 * @param {string} userId
 * @param {object} mission — chaqiruvchi tomonidan tekshirilgan Mission yozuvi
 */
export async function missiyaniBelgila(userId, mission) {
  const today = missiyaKuni()

  // TASDIQLANMAGAN EMAIL — MUKOFOT YO'Q.
  //
  // Ko'p akkaunt ochib tanga yig'ishga qarshi asosiy to'siq shu.
  // Tekshiruv mukofot beriladigan YAGONA joyda turibdi, chaqiruvchi
  // yo'llarda emas: yangi chaqiruvchi qo'shilganda uni unutib
  // qoldirish mumkin bo'lmasin.
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerified: true },
  })

  if (!user?.emailVerified) {
    return {
      success: false,
      message: 'Mukofot olish uchun avval emailingizni tasdiqlang',
      emailKerak: true,
    }
  }

  const tanga = tangaMiqdori(mission.xpReward)

  // Tranzaksiya + User qatorini FOR UPDATE qulflash:
  // 2- va 3-missiya parallel yakunlansa +1 star va +15 bonus tanga 2 marta yozilmasligi shart.
  const txBajar = async (tx) => {
    if (typeof tx?.$queryRaw === 'function') {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`
    }

    try {
      await tx.missionCompletion.create({
        data: { userId, missionId: mission.id },
      })
    } catch (err) {
      if (err?.code === 'P2002') {
        return { dublikat: true }
      }
      throw err
    }

    await tx.user.update({
      where: { id: userId },
      data: {
        experience: { increment: mission.xpReward },
        totalPoints: { increment: mission.xpReward },
        totalMissions: { increment: 1 },
        coins: { increment: tanga },
      },
    })

    const bajarilgan = await tx.missionCompletion.count({
      where: { userId, mission: { date: today } },
    })

    const bugungiMissiyalar = await tx.mission.count({ where: { date: today } })

    let starEarned = false
    let bonusTanga = 0

    if (bugungiMissiyalar > 0 && bajarilgan === bugungiMissiyalar) {
      bonusTanga = HAMMASI_BONUS_TANGA
      await tx.user.update({
        where: { id: userId },
        data: {
          stars: { increment: 1 },
          weeklyStars: { increment: 1 },
          monthlyStars: { increment: 1 },
          coins: { increment: bonusTanga },
        },
      })
      starEarned = true
    }

    return { dublikat: false, bajarilgan, bugungiMissiyalar, starEarned, bonusTanga }
  }

  const txNatija =
    typeof prisma?.$transaction === 'function' ? await prisma.$transaction(txBajar) : await txBajar(prisma)

  if (txNatija.dublikat) {
    return {
      success: false,
      message: 'Bu missiya allaqachon bajarilgan',
      allaqachonBajarilgan: true,
    }
  }

  // Faoliyat grafigi uchun qayd
  await trackActivity(userId, 'mission', mission.xpReward)

  const { bajarilgan, bugungiMissiyalar, starEarned, bonusTanga } = txNatija
  const jamiTanga = tanga + bonusTanga

  return {
    success: true,
    message: `✓ Missiya bajarildi: ${mission.title} (+${mission.xpReward} XP)`,
    mission: {
      id: mission.id,
      title: mission.title,
      xpReward: mission.xpReward,
    },
    coinsEarned: jamiTanga,
    starEarned,
    todayCompleted: bajarilgan,
    todayTotal: bugungiMissiyalar,
  }
}

/**
 * Turi bo'yicha bugungi missiyani topib bajaradi.
 * Quiz yechilgandek hodisalarda avtomatik chaqiriladi.
 *
 * @param {string} userId
 * @param {string} missionType — 'quiz', 'video', 'friend'
 */
export async function completeMission(userId, missionType) {
  try {
    const today = missiyaKuni()

    const mission = await prisma.mission.findFirst({
      where: { date: today, type: missionType },
    })

    if (!mission) {
      return { success: false, message: 'Bugungi missiya topilmadi' }
    }

    const mavjud = await prisma.missionCompletion.findUnique({
      where: { userId_missionId: { userId, missionId: mission.id } },
    })

    if (mavjud) {
      return { success: false, message: 'Missiya allaqachon bajarilgan' }
    }

    return await missiyaniBelgila(userId, mission)
  } catch (error) {
    console.error('[Mission Complete Error]:', error)
    return { success: false, message: 'Xatolik: ' + error.message }
  }
}

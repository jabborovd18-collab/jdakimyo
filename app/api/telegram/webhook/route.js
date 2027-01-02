// app/api/telegram/webhook/route.js
//
// Telegram bot yangiliklarini qabul qiladi.
//
// NEGA SIR KALIT SHART. Bu manzil internetda ochiq turadi va uni
// topgan har kim o'zini Telegram deb ko'rsatib soxta "xabar" yubora
// olardi — masalan `/start <begona-kod>` yozib, birovning hisobini
// o'z Telegramiga ulab olardi. Telegram `setWebhook` da berilgan
// kalitni har so'rovda sarlavhada qaytaradi; shuni tekshiramiz.
//
// NEGA DOIM 200. Telegram 200 dan boshqa javob olsa, o'sha yangilikni
// qayta-qayta yuboraveradi. Bizning ichki xatoyimiz tufayli bitta
// buzuq xabar cheksiz takrorlanib, navbatni to'sib qo'yardi. Shuning
// uchun xatolar konsolga yoziladi, javob esa baribir 200 bo'ladi.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { vaqtBoyichaTeng, tasodifiyKod } from '@/lib/xavfsiz'

export const maxDuration = 60;
import {
  telegramYubor, tgHimoyala, telegramSozlanganmi, TUGMALAR, sarlavhaBelgisi,
  tugmaJavobi, xabarniTahrirla, guruhAdminmi,
} from '@/lib/telegram'
import {
  TUGMA,
  guruhSozlamaAlmashtir,
  guruhSozlamasi,
  yangilikNatijasi,
  yangilikTaklifi,
  yangilikniTarqat,
} from '@/lib/telegram-yangilik'
import { bugungiIqtibos, iqtibosMatni } from '@/lib/iqtibos'
import { xabarYubor } from '@/lib/bildirishnoma'
import { koprukkaUzat, kopruSozlanganmi, saytniki } from '@/lib/telegram-kopruk'
import { guruhAiChaqirildimi } from '@/lib/telegram-yonaltirish'
import {
  sertifikatEgasiniTekshir,
  sertifikatRoyxatiXabari,
  sertifikatTelegramgaYubor,
} from '@/lib/telegram-sertifikat'
import {
  aiRejimdami,
  aiRejimniBoshla,
  aiRejimniTugat,
  shaxsiyAiXabariniBajar,
  guruhAiXabariniBajar,
} from '@/lib/telegram-ai-handler'
import {
  ilovaTelegramBekorQil,
  ilovaTelegramTaklifYubor,
  ilovaTelegramTasdiqla,
} from '@/lib/ilova-kurs-auth'
import { ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { tolovniQarorQil } from '@/lib/ilova-tolov'
import { isAdminRole } from '@/lib/roles'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { profilLogYoz } from '@/lib/profil-log'

const SAYT = 'https://www.jdakimyo.uz'

/** Ilova kanali — APK va yangilanishlar shu yerda e'lon qilinadi */
const ILOVA_KANALI = process.env.ILOVA_KANALI || 'https://t.me/jdakimyo_ilova'

/** Platformaning rasmiy kanali — darslar va yangiliklar */
const RASMIY_KANAL = process.env.RASMIY_KANAL || 'https://t.me/jdakimyouz'

/**
 * Botning @nomi — guruhdan shaxsiy chatga havola qo'yish uchun.
 *
 * Guruhda "menga shaxsiy yozing" deb aytish yetarli emas: odam botni
 * qidirib topishi kerak bo'ladi va ko'pchilik shu joyda to'xtaydi.
 */
function botNominiTozala(raw) {
  if (!raw) return 'jdakimyouzbot'
  return String(raw)
    .replace(/^https?:\/\/t\.me\//i, '')
    .replace(/^@/, '')
    .trim()
    .toLowerCase()
}

const BOT_NOMI = botNominiTozala(process.env.TELEGRAM_BOT_USERNAME || 'jdakimyouzbot')

export async function POST(request) {
  // Sozlanmagan bo'lsa jimgina qaytamiz: bu holat faqat kalit
  // qo'yilmagan muhitda bo'ladi va xato yozib navbatni to'ldirish
  // hech narsa bermaydi.
  if (!telegramSozlanganmi() || !process.env.TELEGRAM_WEBHOOK_SIR) {
    return NextResponse.json({ ok: true })
  }

  const kalit = request.headers.get('x-telegram-bot-api-secret-token') || ''
  if (!vaqtBoyichaTeng(kalit, process.env.TELEGRAM_WEBHOOK_SIR)) {
    // Bu YAGONA joy 200 emas: haqiqiy Telegram bunday javob olmaydi,
    // demak qayta yuborish muammosi ham yo'q.
    return NextResponse.json({ error: 'Ruxsat yo\'q' }, { status: 401 })
  }

  try {
    const yangilik = await request.json()

    // BOT BLOKLANGANI. Odam botni bloklaganda Telegram xabar emas,
    // `my_chat_member` yuboradi. Buni ushlamasak, yozuv bazada tirik
    // bo'lib qolaverar va har e'londa o'sha o'lik manzilga urinib
    // ko'rilardi.
    if (yangilik?.my_chat_member) {
      await azolikOzgardi(yangilik.my_chat_member)
      return NextResponse.json({ ok: true })
    }

    // KANALGA YANGI POST — JDA KIMYO NEWS. Bot admin bo'lgan har
    // qanday kanaldan kelishi mumkin; xavfsizlik tugma bosilganda
    // tekshiriladi (faqat superadmin tarqata oladi).
    if (yangilik?.channel_post) {
      const post = yangilik.channel_post
      // Botning O'Z xabari (tasdiq tugmasi) qayta ishlanmasin —
      // aks holda cheksiz halqa hosil bo'lardi.
      if (!post.from?.is_bot && post.chat?.id) {
        await yangilikTaklifi({
          kanalId: String(post.chat.id),
          xabarId: post.message_id,
        }).catch((e) => console.error('[Yangilik taklifi]', e.message))
      }
      return NextResponse.json({ ok: true })
    }

    if (yangilik?.callback_query) {
      const cb = yangilik.callback_query
      const cbChat = cb.message?.chat

      // SAYT O'ZI ISHLAYDIGAN TUGMALAR. `sayt:` old qo'shimchasi
      // bo'lgani ko'prikka uzatilmaydi: yangilik tarqatish va guruh
      // sozlamalari saytning bazasida yashaydi.
      if (String(cb.data || '').startsWith('sayt:')) {
        await saytTugmasi(cb).catch((e) => console.error('[Sayt tugmasi]', e.message))
        return NextResponse.json({ ok: true })
      }

      // Eski quiz tugmalarini bosganda Telegram yuklanish holatida qolmasin.
      if (/^(quiz|qb|oq):/.test(String(cb.data || ''))) {
        await tugmaJavobi(cb.id, 'Telegram testlari yopildi.', true)
        return NextResponse.json({ ok: true })
      }

      if (String(cb.data || '').startsWith('tqd:')) {
        await tugmaJavobi(cb.id, 'Prezentatsiya yaratish o‘chirildi.', true)
        return NextResponse.json({ ok: true })
      }

      if (cbChat?.type !== 'private') {
        return NextResponse.json({ ok: true })
      }

      await koprukka(yangilik, cbChat?.id)
      return NextResponse.json({ ok: true })
    }

    const xabar = yangilik?.message
    const chatId = xabar?.chat?.id

    if (!chatId) {
      return NextResponse.json({ ok: true })
    }

    // GURUHDA bot suhbatga aralashmaydi — faqat bitta buyruqqa javob
    // beradi. Har xabarga javob yozadigan bot guruhdan darrov
    // chiqarib yuboriladi.
    if (xabar.chat?.type === 'group' || xabar.chat?.type === 'supergroup') {
      const guruhMatn = (xabar.text || xabar.caption || '').trim()
      // Guruhda reply tasodifiy AI xarajatini boshlamasin. Faqat
      // aniq @teg odamning AI ni ataylab chaqirganini bildiradi.
      const botTegQilindi = guruhAiChaqirildimi(guruhMatn, BOT_NOMI)

      if (botTegQilindi) {
        await guruhAiXabariniBajar({
          chatId: String(chatId),
          xabar,
          botUsername: BOT_NOMI,
        }).catch((e) => console.error('[Guruh AI xatosi]', e.message))
        return NextResponse.json({ ok: true })
      }

      if (/^\/iqtibos(@\w+)?$/.test(guruhMatn)) {
        await guruhgaIqtibos(String(chatId))
        return NextResponse.json({ ok: true })
      }

      // Guruhda /arena va /oyinlar — Telegram cheklovi sabab `web_app` emas, xavfsiz bot start havolasi
      if (/^\/(arena|oyinlar)(@\w+)?$/i.test(guruhMatn)) {
        await telegramYubor(
          String(chatId),
          '<b>JDA Kimyo — O‘yinlar Arenasi</b>\n\n' +
            '7 ta kimyo o‘yini, kunlik topshiriqlar va do‘stlar bilan bellashuvlar Telegram ichida!',
          {
            havolalar: [
              { matn: 'Arenani ochish', url: `https://t.me/${BOT_NOMI}?start=arena` },
            ],
          },
        )
        return NextResponse.json({ ok: true })
      }

      // GURUH SOZLAMALARI saytniki — iqtibos va yangilik bayroqlari
      // `TelegramGuruh` jadvalida. Shuning uchun bu buyruq ko'prikka
      // uzatilmaydi.
      if (/^\/(sozlama|settings|setings)(@\w+)?$/i.test(guruhMatn)) {
        await guruhSozlamasi(String(chatId))
        return NextResponse.json({ ok: true })
      }

      return NextResponse.json({ ok: true })
    }

    if (xabar.chat?.type !== 'private') {
      return NextResponse.json({ ok: true })
    }

    const matn = (xabar.text || xabar.caption || '').trim()

    // Avvalgi xabarlardagi klaviatura va tarqatilgan havolalar saqlanib qolishi mumkin.
    if (
      matn === '🧩 Quiz yaratish' ||
      /^\/(newquiz|myquiz|quizes|quizfile|quizstats|quiz|test|natija)(?:@\w+)?(?:\s|$)/i.test(matn) ||
      /^\/start(?:@\w+)?\s+q_/i.test(matn)
    ) {
      await telegramYubor(String(chatId), 'Telegram testlari yopildi.', { klaviatura: true })
      return NextResponse.json({ ok: true })
    }

    if (matn === '🎓 Prezentatsiya') {
      await telegramYubor(String(chatId), 'Prezentatsiya yaratish o‘chirildi.', { klaviatura: true })
      return NextResponse.json({ ok: true })
    }

    // 1. AI REJIMINI BOSHLASH TUGMASI YOKI /ai BUYRUG'I
    if (matn === TUGMALAR.ai || matn === '/ai') {
      await aiRejimniBoshla(String(chatId), xabar.from?.first_name)
      return NextResponse.json({ ok: true })
    }

    // 2. AI REJIMIDAN CHIQISH TUGMASI YOKI /chiqish BUYRUG'I
    if (matn === '🚪 AI rejimidan chiqish' || matn === '/chiqish') {
      await aiRejimniTugat(String(chatId))
      return NextResponse.json({ ok: true })
    }

    // 3. AGAR FOYDALANUVCHI AI REJIMIDA BO'LSA (/start deep-linklar bundan mustasno!)
    if (aiRejimdami(String(chatId)) && !/^\/start(?:@\w+)?(?:\s|$)/i.test(matn)) {
      await shaxsiyAiXabariniBajar({
        chatId: String(chatId),
        xabar,
        username: xabar.from?.username,
        ism: xabar.from?.first_name,
      }).catch((e) => console.error('[Shaxsiy AI xatosi]', e.message))
      return NextResponse.json({ ok: true })
    }

    // MATNSIZ XABAR (va AI rejimida bo'lmagan holatda) — Python botga uzatiladi
    if (!xabar.text) {
      await koprukka(yangilik, chatId)
      return NextResponse.json({ ok: true })
    }

    // Sayt o'ziniki bo'lmagan HAMMA narsani Python botga uzatadi
    if (!saytniki(matn, Object.values(TUGMALAR))) {
      await koprukka(yangilik, chatId)
      return NextResponse.json({ ok: true })
    }

    await buyruqniBajar({
      chatId: String(chatId),
      matn,
      username: xabar.from?.username || null,
      ism: [xabar.from?.first_name, xabar.from?.last_name].filter(Boolean).join(' ') || null,
    })
  } catch (e) {
    console.error('[Telegram webhook]', e.message)
  }

  return NextResponse.json({ ok: true })
}

/**
 * Yangilikni Python botga (PDF xizmati) uzatadi.
 *
 * Muvaffaqiyatli bo'lsa BU YERDA hech narsa yozilmaydi — javobni
 * Python bot o'zi yozadi. Faqat uzatib bo'lmagan holatda foydalanuvchi
 * sababini biladi: aks holda bot butunlay jim qolib, odam "buzilibdi"
 * deb o'ylardi.
 */
async function koprukka(yangilik, chatId) {
  const id = chatId ? String(chatId) : ''

  // Javob yozib bo'lmaydigan yangiliklar ham bor (`poll_answer` da
  // chat yo'q). Ular jimgina uzatiladi.
  const javobBer = (matn, qoshimcha) =>
    id ? telegramYubor(id, matn, qoshimcha) : undefined

  if (!kopruSozlanganmi()) {
    return javobBer(
      'Bunday buyruq yo\'q. Pastdagi tugmalardan foydalaning yoki /yordam yozing.',
      { klaviatura: true }
    )
  }

  const natija = await koprukkaUzat(yangilik)
  if (natija.ok) return

  if (natija.sabab === 'uxlayapti') {
    return javobBer(
      '⏳ Xizmat uyg\'onmoqda — bir daqiqadan keyin qayta yuboring.\n\n' +
        'Bu uzoq vaqt foydalanilmaganda bir marta sodir bo\'ladi.',
      { klaviatura: true }
    )
  }

  return javobBer(
    '⚠️ PDF xizmati hozir ishlamayapti. Birozdan keyin urinib ko\'ring.',
    { klaviatura: true }
  )
}

/**
 * Sayt o'zi ishlaydigan inline tugmalar (`sayt:` bilan boshlanadi).
 *
 * Telegram tugma bosilganini TASDIQLASHNI kutadi — `answerCallbackQuery`
 * yuborilmasa foydalanuvchi ekranida soat aylanaverib, tugma buzuq
 * bo'lib ko'rinadi. Shuning uchun har yo'lda javob beriladi.
 */
async function saytTugmasi(cb) {
  const qiymat = String(cb.data || '')
  const chat = cb.message?.chat

  // ── JDA Kimyo Ilova Telegram kirishini 2-bosqichda tasdiqlash / rad etish (K-2 CSRF himoyasi) ──
  if (qiymat.startsWith('sayt:ilova_kirish:')) {
    if (chat?.type && chat.type !== 'private') {
      return tugmaJavobi(cb.id, 'Faqat shaxsiy chatda ishlaydi', true)
    }
    const qismlar = qiymat.split(':')
    const qaror = qismlar[2]
    const kirishToken = qismlar.slice(3).join(':')
    const tgId = String(cb.from?.id || chat?.id || '')
    if (!tgId || !kirishToken) {
      return tugmaJavobi(cb.id, 'Noto‘g‘ri so‘rov', true)
    }
    if (qaror === 'no') {
      await ilovaTelegramBekorQil({ chatId: tgId, token: kirishToken })
      await tugmaJavobi(cb.id, 'Kirish bekor qilindi')
      if (chat?.id && cb.message?.message_id) {
        await xabarniTahrirla(
          String(chat.id),
          cb.message.message_id,
          '❌ <b>Kirish so‘rovi bekor qilindi.</b>\n\nAgar bu siz bo‘lmasangiz, hisobingiz xavfsiz.',
          [],
        ).catch(() => {})
      }
      return { ok: true }
    }
    if (qaror === 'ok') {
      await tugmaJavobi(cb.id, 'Tasdiqlanmoqda...')
      if (chat?.id && cb.message?.message_id) {
        await xabarniTahrirla(
          String(chat.id),
          cb.message.message_id,
          '✅ <b>Kirish so‘rovi tasdiqlandi.</b>',
          [],
        ).catch(() => {})
      }
      const ism = [cb.from?.first_name, cb.from?.last_name].filter(Boolean).join(' ') || null
      await ilovaTelegramTasdiqla({
        chatId: tgId,
        token: kirishToken,
        username: cb.from?.username || null,
        ism,
      })
      return { ok: true }
    }
    return tugmaJavobi(cb.id, 'Noma’lum amal', true)
  }

  // ── To'lov chekini 1-klik tasdiqlash / rad etish (Superadmin) ──
  if (qiymat.startsWith('sayt:tolov:')) {
    const [, , amal, tolovId] = qiymat.split(':')
    const tgId = String(cb.from?.id || chat?.id || '')
    const ulangan = tgId
      ? await prisma.telegramUlanish.findUnique({
          where: { chatId: tgId },
          select: { user: { select: { id: true, role: true, isBanned: true } } },
        })
      : null
    if (!ulangan?.user || ulangan.user.isBanned || !isAdminRole(ulangan.user.role)) {
      return tugmaJavobi(cb.id, 'Bu tugma faqat faol admin uchun.', true)
    }

    const qaror = amal === 'rad' ? 'rad' : 'tasdiqlash'
    if (qaror === 'tasdiqlash' && ilovaFaqatBepulBosqichmi()) {
      return tugmaJavobi(cb.id, '1-bosqichda pullik kurs tasdiqlash vaqtincha yopiq.', true)
    }
    const natija = await tolovniQarorQil({
      tolovId,
      adminUserId: ulangan.user.id,
      adminRole: ulangan.user.role,
      qaror,
    })

    if (!natija.ok) {
      return tugmaJavobi(cb.id, natija.xato || 'Bajarib bo‘lmadi', true)
    }

    await prisma.auditLog
      .create({
        data: {
          adminId: ulangan.user.id,
          action: qaror === 'tasdiqlash' ? 'TOLOV_TASDIQLANDI' : 'TOLOV_RAD_ETILDI',
          targetType: 'Tolov',
          targetId: tolovId,
          details: 'Telegram 1-klik',
        },
      })
      .catch(() => {})

    await tugmaJavobi(cb.id, qaror === 'tasdiqlash' ? 'Tasdiqlandi ✓' : 'Rad etildi ✗')
    if (chat?.id && cb.message?.message_id) {
      const holatBelgisi = qaror === 'tasdiqlash' ? '✅ <b>TASDIQLANDI</b>' : '❌ <b>RAD ETILDI</b>'
      const eskiMatn = tgHimoyala(cb.message.text || 'To‘lov cheki')
      await xabarniTahrirla(
        String(chat.id),
        cb.message.message_id,
        `${eskiMatn}\n\n${holatBelgisi}`,
        [],
      ).catch(() => {})
    }
    return { ok: true }
  }

  // ── Yangilikni guruhlarga tarqatish ──
  if (qiymat.startsWith('sayt:yangilik:')) {
    const xabarId = Number(qiymat.split(':')[2])
    if (!chat?.id || !Number.isFinite(xabarId)) {
      return tugmaJavobi(cb.id, 'Xato so\'rov', true)
    }

    await tugmaJavobi(cb.id, 'Yuborilmoqda...')
    const natija = await yangilikniTarqat({
      kanalId: String(chat.id),
      xabarId,
      bosganTgId: cb.from?.id,
    })
    // Tugma o'sha xabarda emas, TASDIQ xabarida turadi
    return yangilikNatijasi({
      kanalId: String(chat.id),
      xabarId: cb.message.message_id,
      natija,
    })
  }

  // ── Sertifikat PDF ni yuklab yuborish ──
  if (qiymat.startsWith('sayt:certpdf:')) {
    const certId = qiymat.slice('sayt:certpdf:'.length).trim()
    const senderChatId = String(cb.from?.id || chat?.id || '')
    const targetChatId = String(chat?.id || cb.from?.id || '')
    if (!senderChatId || !targetChatId || !certId) {
      return tugmaJavobi(cb.id, "Xato so'rov", true)
    }

    const tekshiruv = await sertifikatEgasiniTekshir({
      chatId: senderChatId,
      certId,
    })
    if (!tekshiruv.ok) {
      const xatoMatn =
        tekshiruv.sabab === 'ulanmagan'
          ? 'Hisobingiz botga ulanmagan'
          : tekshiruv.sabab === 'egasi_emas'
          ? 'Bu sertifikat sizning hisobingizga tegishli emas'
          : 'Sertifikat topilmadi'
      return tugmaJavobi(cb.id, xatoMatn, true)
    }

    await tugmaJavobi(cb.id, 'PDF tayyorlanmoqda...')
    const natija = await sertifikatTelegramgaYubor({
      chatId: targetChatId,
      sertifikat: tekshiruv.sertifikat,
    })
    if (!natija.ok) {
      return telegramYubor(
        targetChatId,
        "⚠️ Sertifikat PDF tayyorlashda xatolik yuz berdi. Keyinroq qayta urinib ko'ring."
      )
    }
    return natija
  }

  // ── Guruh sozlamalari ──
  if (qiymat === TUGMA.guruhIqtibos || qiymat === TUGMA.guruhYangilik) {
    const guruhId = String(chat?.id || '')
    const bosganTgId = cb.from?.id
    let ruxsat = await guruhAdminmi(guruhId, bosganTgId)
    if (!ruxsat && bosganTgId) {
      const ulanish = await prisma.telegramUlanish
        .findUnique({
          where: { chatId: String(bosganTgId) },
          select: { user: { select: { role: true, isBanned: true } } },
        })
        .catch(() => null)
      if (ulanish?.user && !ulanish.user.isBanned && isAdminRole(ulanish.user.role)) {
        ruxsat = true
      }
    }
    if (!ruxsat) {
      return tugmaJavobi(cb.id, 'Faqat guruh adminlari o‘zgartira oladi', true)
    }

    const maydon = qiymat === TUGMA.guruhIqtibos ? 'iqtibos' : 'yangilik'
    const natija = await guruhSozlamaAlmashtir(guruhId, maydon)
    if (!natija.ok) return tugmaJavobi(cb.id, 'Guruh topilmadi', true)

    await tugmaJavobi(cb.id, natija.yoqildi ? 'Yoqildi' : 'O\'chirildi')
    // Xabar yangilanadi — holat darhol ko'rinsin
    return guruhSozlamasi(guruhId)
  }

  return tugmaJavobi(cb.id, '')
}

/** Guruhga bugungi iqtibosni yuboradi (/iqtibos buyrug'i) */
async function guruhgaIqtibos(chatId) {
  const iqtibos = await bugungiIqtibos()
  return telegramYubor(chatId, iqtibosMatni(iqtibos, tgHimoyala), {
    havola: { matn: 'JDA KIMYO', url: SAYT },
  })
}

/**
 * Kod necha daqiqa yashaydi.
 *
 * AVVAL IKKI DAQIQA EDI VA BU XATO EDI. Odam kodni telefonda o'qiydi,
 * kompyuterga o'tadi, sozlamalarni topadi va teradi — birinchi safar
 * bu ikki daqiqadan uzoq davom etadi. Natijada kod ishlatilishidan
 * oldin kuyar va foydalanuvchi "bot kod berdi, sayt noto'g'ri deydi"
 * degan holatga tushardi.
 *
 * O'n daqiqa xavfsizlikni deyarli pasaytirmaydi: kod bir martalik,
 * olti belgili (31 belgidan — 887 million variant) va uni ishlatish
 * uchun saytdagi tayyor sessiya kerak. Saytdan botga yuboriladigan
 * kod ham o'n daqiqa yashaydi.
 */
const BOT_KOD_DAQIQA = 10

/**
 * Chalkashadigan belgilarsiz alifbo (0/O, 1/I/L yo'q) — kodni odam
 * telefondan o'qib kompyuterga ko'chiradi.
 */
const ALIFBO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function kodYarat() {
  return tasodifiyKod(ALIFBO, 8)
}

/**
 * IKKINCHI ULANISH USULI — botdan kod olish.
 *
 * Birinchi usulda odam avval saytga kirib, sozlamalarni topib, kod
 * olishi kerak edi. Amalda odam botni oldin topadi (Telegram doim
 * ochiq) va o'sha yerdan boshlashni xohlaydi.
 *
 * Xabarda kod HAM, havola HAM beriladi: havolani bosgan odam hech
 * narsa termaydi, kod esa boshqa qurilmada ochgan odam uchun.
 */
async function kodBer({ chatId, username }) {
  const tez = await tezlikOshdimiDb(
    `tg-webhook-kod:${chatId}`,
    [{ soni: 5, oynaMs: 5 * 60_000, xabar: '⏳ Juda ko‘p kod so‘raldi. Birozdan keyin qayta urinib ko‘ring.' }],
    prisma
  )
  if (tez) {
    return telegramYubor(chatId, tez, { klaviatura: true })
  }

  const ulangan = await prisma.telegramUlanish.findUnique({
    where: { chatId },
    select: { id: true },
  })
  if (ulangan) {
    // UZISHGA UNDAMAYMIZ. Bu yerda avval "uzish uchun /uzish yozing"
    // deb turardi va odam kod olish uchun shu yo'ldan yurib,
    // ishlab turgan ulanishini yo'qotardi.
    return telegramYubor(
      chatId,
      '✅ Hisobingiz allaqachon ulangan — yangi kod kerak emas.\n\n' +
        'Pastdagi tugmalardan foydalaning.',
      { klaviatura: true }
    )
  }

  const amalQiladi = new Date(Date.now() + BOT_KOD_DAQIQA * 60 * 1000)

  // Har so'rovda eski kod almashtiriladi; tasodifiy P2002 to'qnashuvida qayta yaratamiz.
  let kod = null
  for (let urinish = 0; urinish < 5; urinish += 1) {
    const nomzod = kodYarat()
    try {
      await prisma.telegramBotKod.upsert({
        where: { chatId },
        create: { chatId, kod: nomzod, username, amalQiladi },
        update: { kod: nomzod, username, amalQiladi, urinish: 0 },
      })
      kod = nomzod
      break
    } catch (err) {
      if (err?.code === 'P2002' && urinish < 4) continue
      throw err
    }
  }
  if (!kod) {
    return telegramYubor(chatId, '⚠️ Kod yaratib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.', { klaviatura: true })
  }

  return telegramYubor(
    chatId,
    `<b>Ulanish kodi</b>\n\n<code>${kod}</code>\n\n` +
      `Kodni JDA Kimyo ilovasidagi <b>Profil → Telegramni ulash</b> bo‘limiga kiriting.\n` +
      `Kod ${BOT_KOD_DAQIQA} daqiqa amal qiladi. Uni begonalarga bermang.`,
    { klaviatura: true }
  )
}

/**
 * Bot bilan a'zolik holati o'zgardi (bloklandi yoki qayta ochildi).
 *
 * Bloklanganda ulanish O'CHIRILMAYDI, faqat xabar oqimi to'xtaydi.
 * Sabab: odam botni qayta ochsa, hisobini boshqatdan ulashga
 * majburlash ortiqcha — saytdagi bog'lanish saqlanib qolgani yaxshi.
 * O'lik yozuvni e'lon yuborish paytida ham tozalaymiz.
 */
async function azolikOzgardi(hodisa) {
  const chat = hodisa?.chat
  const chatId = String(chat?.id || '')
  const holat = hodisa?.new_chat_member?.status
  if (!chatId || !holat) return

  // GURUH — botni qo'shishgan yoki chiqarishgan
  if (chat.type === 'group' || chat.type === 'supergroup') {
    return guruhOzgardi({
      chatId,
      chat,
      holat,
      // Eski holat kerak: usiz oddiy a'zodan adminga ko'tarilish ham
      // "yangi qo'shildi" deb qabul qilinardi
      eskiHolat: hodisa?.old_chat_member?.status,
      kim: hodisa?.from,
    })
  }

  // `kicked` — bloklangan, `member` — qayta ochilgan
  if (holat !== 'kicked' && holat !== 'member') return

  await prisma.telegramUlanish
    .updateMany({ where: { chatId }, data: { xabarlar: holat === 'member' } })
    .catch(() => {})
}

/**
 * Bot guruhga qo'shildi yoki chiqarildi.
 *
 * Yozuv O'CHIRILMAYDI, faqat `faol` almashadi: bot qayta qo'shilsa,
 * "iqtibos yuborilmasin" degan sozlama saqlanib qolgani yaxshi —
 * aks holda uni har safar qaytadan o'chirishga to'g'ri kelardi.
 */
async function guruhOzgardi({ chatId, chat, holat, eskiHolat, kim }) {
  const ichkarida = holat === 'member' || holat === 'administrator'
  const nom = chat.title || null
  const qoshgan = kim?.username ? `@${kim.username}` : kim?.first_name || null

  await prisma.telegramGuruh
    .upsert({
      where: { chatId },
      create: { chatId, nom, qoshgan, faol: ichkarida },
      // Nom o'zgarishi mumkin — har hodisada yangilanadi
      update: { nom, faol: ichkarida },
    })
    .catch(() => {})

  if (!ichkarida) return

  // SALOM FAQAT HAQIQIY QO'SHILISHDA.
  //
  // `my_chat_member` bot rolining HAR o'zgarishida keladi — jumladan
  // oddiy a'zodan administratorga ko'tarilganda ham. Ilgari bu yerda
  // faqat yangi holat tekshirilardi va botni adminlikka ko'targan
  // odam salomni ikkinchi marta ko'rardi. Eski holat "chiqarilgan"
  // yoki "yo'q" bo'lsagina bu haqiqiy kirish.
  const yangiKirdi = !eskiHolat || eskiHolat === 'left' || eskiHolat === 'kicked'
  if (!yangiKirdi) return

  await telegramYubor(
    chatId,
    '👋 Salom! Men — <b>JDA KIMYO</b> boti.\n' +
      'jdakimyo.uz — o\'zbek tilidagi oliy kimyo platformasi.\n\n' +
      '<b>Shu guruhda nima qila olaman:</b>\n' +
      '📜 Har kuni bitta kimyoviy iqtibos yuboraman\n' +
      '📰 Platforma yangiliklarini yetkazaman\n\n' +
      '⚙️ <code>/sozlama</code> — iqtibos va yangiliklarni yoqib-o\'chirish\n\n' +
      'Suhbatga aralashmayman — faqat buyruqlarga javob beraman.',
    {
      havolalar: [
        { matn: '🤖 Menga shaxsiy yozish', url: `https://t.me/${BOT_NOMI}` },
        { matn: '🌐 jdakimyo.uz', url: SAYT },
      ],
    }
  ).catch(() => {})
}

async function buyruqniBajar({ chatId, matn, username, ism }) {
  // `/start ABC123` yoki `/start ilova_<token>` — deep link orqali kelgan kod
  const start = matn.match(/^\/start(?:@\w+)?\s+(\S+)$/)
  if (start) {
    if (start[1].startsWith('ilova_')) {
      // K-2: /start ilova_<token> darhol tasdiqlamaydi — avval qurilma ko'rsatilib,
      // foydalanuvchidan inline tugma orqali aniq tasdiq olinadi.
      return ilovaTelegramTaklifYubor({
        chatId,
        token: start[1].slice('ilova_'.length),
        username,
        ism,
      })
    }
    if (start[1].startsWith('chal_')) {
      const chalKod = start[1].slice('chal_'.length).trim().toUpperCase()
      return bellashuvBotHavola({ chatId, chalKod })
    }
    if (start[1] === 'arena' || start[1] === 'oyinlar' || start[1].startsWith('oyin_') || start[1].startsWith('ref_')) {
      const slug = start[1].startsWith('oyin_') ? start[1].slice('oyin_'.length).toLowerCase() : ''
      const refKod = start[1].startsWith('ref_') ? start[1].slice('ref_'.length).trim() : ''
      return arena({ chatId, slug, refKod })
    }
    return bogla({ chatId, kod: start[1], username })
  }

  // Doimiy klaviaturadagi tugmalar oddiy MATN bo'lib keladi, buyruq
  // emas — shuning uchun ular buyruqlar bilan bir qatorda tekshiriladi.
  switch (matn) {
    case TUGMALAR.oyinlar:
      return arena({ chatId })
    case TUGMALAR.ulash:
      return kodBer({ chatId, username })
    case TUGMALAR.xabarlar:
      return xabarlarMarkazi({ chatId })
    case TUGMALAR.holat:
      return holat({ chatId })
    case TUGMALAR.yordam:
      return yordam({ chatId })
  }

  const buyruq = matn.split(/\s+/)[0].toLowerCase().replace(/@\w+$/, '')

  switch (buyruq) {
    case '/start':
      return salomlash({ chatId, ism })
    case '/kod':
      return kodBer({ chatId, username })
    case '/xabarlar':
      return xabarlarMarkazi({ chatId })
    case '/sertifikatlar':
    case '/sertifikatlarim':
      return sertifikatlarRoyxati({ chatId })
    case '/holat':
      return holat({ chatId })
    case '/sozlama':
      return xabarlarniAlmashtir({ chatId })
    case '/uzish':
      return uzish({ chatId, matn })
    case '/ilova':
      return ilova({ chatId })
    case '/arena':
    case '/oyinlar':
    case '/oyin':
      return arena({ chatId, slug: (matn.split(/\s+/)[1] || '').toLowerCase() })
    case '/rekord':
      return rekordBotXabar({ chatId })
    case '/yordam':
    case '/help':
      return yordam({ chatId })
    default:
      // Bu yerga faqat SAYT_BUYRUQLARI dagi, lekin yuqorida
      // ushlanmagan buyruq tushishi mumkin — ya'ni amalda hech qachon.
      return yordam({ chatId })
  }
}

/**
 * Mobil ilova — kanal havolasi.
 *
 * APK botning O'ZI orqali yuborilmaydi: Bot API fayl chegarasi 50 MB
 * va Expo bilan yasalgan ilova undan katta. Kanalga fayl egasi oddiy
 * foydalanuvchi sifatida yuklaydi (u yerda chegara 2 GB), bot esa
 * faqat havolani beradi. Yon foyda: kanal obunachilari har
 * yangilanishdan avtomatik xabardor bo'ladi.
 */
function arena({ chatId, slug = '', refKod = '' }) {
  const tozaSlug = /^[a-z0-9-]+$/.test(String(slug || '')) ? String(slug) : ''
  const tozaRef = /^\d{6,12}$/.test(String(refKod || '')) ? String(refKod) : ''
  const webAppUrl = tozaSlug
    ? `${SAYT}/tg/oyin/${tozaSlug}`
    : tozaRef
      ? `${SAYT}/tg?ref=${tozaRef}`
      : `${SAYT}/tg`
  return telegramYubor(
    chatId,
    tozaRef
      ? '<b>JDA Kimyo — Do‘stingiz sizni taklif qildi!</b>\n\nO‘yinlar arenasida birinchi o‘yiningizni yakunlang va ikkalangiz ham <b>+3 LP</b> bonus oling.'
      : '<b>JDA Kimyo — O‘yinlar Arenasi</b>\n\n' +
          'Elementlar 2048, Formula Sprint, Kimyo Haqiqat, Kimyoviy pazl, RedOX Arena, Krossvord va Sirli element — barchasi to‘g‘ridan-to‘g‘ri Telegram ichida!\n\n' +
          'Kunlik topshiriqlarni bajaring, <b>LP</b> yig‘ing va reytingda 1-o‘rinni egallang.',
    {
      havolalar: [
        { matn: tozaSlug ? 'O‘yinni ochish' : 'O‘yinlarni boshlash', webAppUrl },
      ],
    },
  )
}

async function bellashuvBotHavola({ chatId, chalKod }) {
  const toza = /^[A-Z2-9]{6,12}$/.test(String(chalKod || '')) ? String(chalKod) : ''
  if (!toza) return arena({ chatId })

  const chal = await prisma.ilovaArenaBellashuv.findUnique({
    where: { kod: toza },
    select: { kod: true, oyinSlug: true, yaratuvchiBall: true, holat: true, tugaydiAt: true },
  }).catch(() => null)

  if (!chal) {
    return telegramYubor(chatId, '<b>Bellashuv topilmadi</b>\n\nHavola eskirgan yoki noto‘g‘ri.', {
      havolalar: [{ matn: 'Arenani ochish', webAppUrl: `${SAYT}/tg` }],
    })
  }
  const oyinNom = chal.oyinSlug === 'kimyo-haqiqat' ? 'Kimyo Haqiqat' : 'Formula Sprint'
  return telegramYubor(
    chatId,
    `<b>${oyinNom} — Bellashuv chaqiruvi!</b>\n\n` +
      `Do‘stingiz <b>${chal.yaratuvchiBall} ball</b> to‘pladi. Aynan shu savollarda o‘ynab ko‘ring — g‘olibga <b>+2 LP</b> bonus!`,
    {
      havolalar: [
        { matn: 'Bellashuvga kirish', webAppUrl: `${SAYT}/tg/oyin/${chal.oyinSlug}?chal=${chal.kod}` },
      ],
    },
  )
}

async function rekordBotXabar({ chatId }) {
  const ulangan = await prisma.telegramUlanish.findUnique({
    where: { chatId },
    select: { userId: true },
  }).catch(() => null)

  if (!ulangan?.userId) {
    return telegramYubor(
      chatId,
      '<b>JDA Kimyo — Arena Rekordlari</b>\n\nHali o‘yinlar arenasida natijangiz yo‘q. Birinchi raundni hoziroq boshlang!',
      { havolalar: [{ matn: 'O‘yinlarni boshlash', webAppUrl: `${SAYT}/tg` }] },
    )
  }

  const [profil, row2048, modullar] = await Promise.all([
    prisma.ilovaArenaProfil.findUnique({ where: { userId: ulangan.userId } }),
    prisma.ilovaArena2048.findUnique({ where: { userId: ulangan.userId }, select: { engYuqoriBall: true } }),
    prisma.ilovaArenaOyinHolat.findMany({
      where: { userId: ulangan.userId },
      select: { oyinSlug: true, engYuqoriBall: true },
    }),
  ])

  const sprintBall = modullar.find((m) => m.oyinSlug === 'formula-sprint')?.engYuqoriBall || 0
  const haqiqatBall = modullar.find((m) => m.oyinSlug === 'kimyo-haqiqat')?.engYuqoriBall || 0
  const jamiLp = profil?.jamiLp || 0
  const ligaKod = profil?.ligaKod || 'bronza'
  const ligaNom = ligaKod.charAt(0).toUpperCase() + ligaKod.slice(1)
  const streak = profil?.streakSoni || 0

  return telegramYubor(
    chatId,
    '<b>Sizning Arena Rekordlaringiz</b>\n\n' +
      `Umumiy LP: <b>${jamiLp} LP</b> (${ligaNom} ligasi)\n` +
      `Olov seriyasi: <b>${streak} kun</b>\n` +
      `Elementlar 2048: <b>${row2048?.engYuqoriBall || 0} ball</b>\n` +
      `Formula Sprint: <b>${sprintBall} ball</b>\n` +
      `Kimyo Haqiqat: <b>${haqiqatBall} ball</b>`,
    { havolalar: [{ matn: 'Arenani ochish', webAppUrl: `${SAYT}/tg` }] },
  )
}

function ilova({ chatId }) {
  return telegramYubor(
    chatId,
    '📱 <b>JDA KIMYO mobil ilovasi</b>\n\n' +
      'Android va iPhone uchun ilovani atigi 1 daqiqada o‘rnating:\n' +
      'havolani <b>Chrome</b> (Android) yoki <b>Safari</b> (iPhone) brauzerida ochib, bosh ekranga qo‘shing.\n\n' +
      'Videoqo‘llanmalar, yangiliklar va yangilanishlar rasmiy kanalda ham joylanadi.',
    {
      havolalar: [
        { matn: '📲 Ilovani o‘rnatish', url: `${SAYT}/ilova` },
        { matn: '📢 Rasmiy ilova kanali', url: ILOVA_KANALI },
      ],
    }
  )
}

/** Kod bo'yicha sayt hisobiga bog'lash */
async function bogla({ chatId, kod, username }) {
  const tozaKod = String(kod || '').trim().toUpperCase()
  if (!/^[A-Z0-9]{6,10}$/.test(tozaKod)) {
    return telegramYubor(
      chatId,
      'Kod noto‘g‘ri.\n\nJDA Kimyo ilovasiga qaytib yangi kod oling.',
      { klaviatura: true }
    )
  }

  const tez = await tezlikOshdimiDb(
    `tg-webhook-bogla:${chatId}`,
    [{ soni: 8, oynaMs: 5 * 60_000, xabar: '⏳ Juda ko‘p urinish. 5 daqiqadan keyin qayta urinib ko‘ring.' }],
    prisma
  )
  if (tez) {
    return telegramYubor(chatId, tez, { klaviatura: true })
  }

  const yozuv = await prisma.telegramKod.findUnique({
    where: { kod: tozaKod },
    include: {
      user: { select: { id: true, fullName: true, username: true, isBanned: true, emailVerified: true } },
    },
  })

  if (!yozuv || yozuv.amalQiladi < new Date()) {
    return telegramYubor(
      chatId,
      'Kod noto‘g‘ri yoki muddati tugagan.\n\nJDA Kimyo ilovasiga qaytib yangi kod oling.',
      { klaviatura: true }
    )
  }

  if (!yozuv.user || yozuv.user.isBanned) {
    return telegramYubor(chatId, '⛔ Ushbu hisob bloklangan. Telegram bog‘lash rad etildi.', { klaviatura: true })
  }

  if (!yozuv.user.emailVerified) {
    return telegramYubor(
      chatId,
      '⚠️ Avval JDA Kimyo ilovasida email manzilingizni tasdiqlang, keyin Telegramni ulang.',
      { klaviatura: true }
    )
  }

  let natija
  try {
    natija = await prisma.$transaction(async (tx) => {
      // Barcha bandlik tekshiruvlari tranzaksiya ichida bajariladi (race condition va jim ustidan yozishga qarshi)
      const chatBand = await tx.telegramUlanish.findUnique({ where: { chatId } })
      if (chatBand && chatBand.userId !== yozuv.userId) {
        return { ok: false, sabab: 'chat_band' }
      }
      const hisobBand = await tx.telegramUlanish.findUnique({ where: { userId: yozuv.userId } })
      if (hisobBand && hisobBand.chatId !== chatId) {
        return { ok: false, sabab: 'hisob_band' }
      }

      const ochirildi = await tx.telegramKod.deleteMany({ where: { id: yozuv.id } })
      if (ochirildi.count !== 1) return { ok: false, sabab: 'ishlatilgan' }

      if (hisobBand) {
        await tx.telegramUlanish.update({
          where: { userId: yozuv.userId },
          data: { username, xabarlar: true },
        })
      } else {
        await tx.telegramUlanish.create({
          data: { userId: yozuv.userId, chatId, username },
        })
      }

      // Shu chat uchun avval olingan /kod yozuvi keraksiz bo'lib qoldi
      await tx.telegramBotKod?.deleteMany?.({ where: { chatId } })?.catch(() => {})
      return { ok: true }
    })
  } catch (err) {
    if (err?.code === 'P2002') {
      return telegramYubor(
        chatId,
        '⚠️ Bu Telegram hisobi yoki profil allaqachon ulangan. Qayta tekshiring.',
        { klaviatura: true }
      )
    }
    throw err
  }

  if (!natija.ok) {
    if (natija.sabab === 'chat_band') {
      return telegramYubor(
        chatId,
        'Bu Telegram hisobi allaqachon boshqa JDA KIMYO hisobiga ulangan.\n\n' +
          'Avval /uzish buyrug‘i bilan uzing, keyin qaytadan ulang.',
        { klaviatura: true }
      )
    }
    if (natija.sabab === 'hisob_band') {
      return telegramYubor(
        chatId,
        '⚠️ Ushbu JDA KIMYO hisobiga allaqachon boshqa Telegram ulangan.\n\n' +
          'Avval JDA Kimyo ilovasidagi Profil → Telegram bo‘limidan eski ulanishni uzing.',
        { klaviatura: true }
      )
    }
    return telegramYubor(chatId, 'Bu kod allaqachon ishlatilgan.', { klaviatura: true })
  }

  // Xavfsizlik logi va ichki bildirishnoma — ulanish izsiz qolmasin
  profilLogYoz({
    userId: yozuv.userId,
    toifa: 'xavfsizlik',
    amal: 'TELEGRAM_ULANDI',
    sarlavha: 'Telegram bot ulandi',
    tafsilot: username ? `@${username}` : null,
    holat: 'muvaffaqiyat',
  }).catch(() => {})

  xabarYubor(yozuv.userId, {
    turi: 'tizim',
    icon: '✈️',
    sarlavha: 'Telegram hisobingiz ulandi',
    matn: username
      ? `@${username} Telegram hisobi profilingizga ulandi. Agar bu siz bo‘lmasangiz, darhol ulanishni uzing.`
      : 'Telegram hisobi profilingizga ulandi. Agar bu siz bo‘lmasangiz, darhol ulanishni uzing.',
    havola: '/profil/telegram',
  }).catch(() => {})

  const nom = yozuv.user.fullName || yozuv.user.username
  return telegramYubor(
    chatId,
    `✅ <b>Telegram hisobingiz ulandi!</b>\n\nSalom, <b>${tgHimoyala(nom)}</b>! Endi bildirishnomalar va eslatmalar shu yerga ham keladi.\n\n` +
      'Endi JDA Kimyo ilovasiga qayting.',
    { klaviatura: true }
  )
}

/**
 * Salomlashuv — botning birinchi taassuroti.
 *
 * IKKI XABAR YUBORILADI. Telegram bitta xabarga bittagina
 * `reply_markup` qo'yishga ruxsat beradi: yo inline havolalar, yo
 * doimiy klaviatura. Yangi kelgan odamga ikkalasi ham kerak —
 * havolalar (sayt va kanal) va tugmalar. Shuning uchun avval
 * tanishtiruv havolalar bilan, keyin qisqa xabar klaviatura bilan
 * yuboriladi.
 */
async function salomlash({ chatId, ism }) {
  const ulangan = await prisma.telegramUlanish.findUnique({ where: { chatId } })
  const salom = `Assalomu alaykum${ism ? `, <b>${tgHimoyala(ism)}</b>` : ''}!`

  if (ulangan) {
    await telegramYubor(
      chatId,
      `${salom}\n\n` +
        'JDA KIMYO hisobingiz ulangan. Saytdagi bildirishnomalarni shu yerga yuboramiz.\n\n' +
        'Oxirgi bildirishnomalar uchun <b>Xabarlar</b> tugmasini bosing. ' +
        'Bildirishnomalarni <code>/sozlama</code> orqali boshqaring.',
      { klaviatura: true }
    )
    return
  }

  await telegramYubor(
    chatId,
    `${salom}\n\n` +
      'JDA KIMYO botiga xush kelibsiz! Saytdagi bildirishnomalar va sertifikatlarni Telegram orqali oling.\n\n' +
      'Hisobni ulash uchun <code>/kod</code> yozing va kodni saytdagi <b>Sozlamalar → Telegram</b> bo‘limiga kiriting.',
    {
      havolalar: [
        { matn: '🌐 Saytda ro\'yxatdan o\'tish', url: `${SAYT}/register` },
        { matn: '📢 Rasmiy kanal', url: RASMIY_KANAL },
        { matn: '📱 Mobil ilova', url: ILOVA_KANALI },
      ],
    }
  )

  // Klaviatura ALOHIDA xabarda — yuqoridagi havolalar bilan bir
  // xabarda bo'la olmaydi. Qisqa qilingan: uzun matn ikki marta
  // takrorlansa, xabar oqimi bosib ketardi.
  return telegramYubor(
    chatId,
    'Hisobni ulash uchun <b>Hisobni ulash</b> tugmasini bosing.',
    { klaviatura: true }
  )
}

/**
 * BILDIRISHNOMALAR MARKAZI — botning asosiy vazifasi.
 *
 * Saytdagi qo'ng'iroqning ko'chma nusxasi: oxirgi xabarlar va
 * o'qilmaganlar soni. Bu yerda O'QILGAN deb belgilanmaydi — odam
 * xabarni saytda ochib, o'sha yerda o'qiydi. Botda belgilansa,
 * kabinetdagi qizil nishon o'zidan-o'zi yo'qolib, odam nimadir
 * o'tkazib yuborganini bilmay qolardi.
 */
async function xabarlarMarkazi({ chatId }) {
  const ulangan = await prisma.telegramUlanish.findUnique({
    where: { chatId },
    select: { userId: true },
  })
  if (!ulangan) return ulanmagan(chatId)

  const [xabarlar, oqilmagan] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: ulangan.userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { icon: true, sarlavha: true, matn: true, oqilgan: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId: ulangan.userId, oqilgan: false } }),
  ])

  if (xabarlar.length === 0) {
    return telegramYubor(
      chatId,
      '🔔 <b>Bildirishnomalar</b>\n\nHozircha xabar yo\'q.',
      { havola: { matn: 'Kabinetni ochish', url: `${SAYT}/profil` } }
    )
  }

  const qatorlar = [
    `🔔 <b>Bildirishnomalar</b>${oqilmagan > 0 ? ` — ${oqilmagan} ta o'qilmagan` : ''}`,
    '',
  ]

  for (const x of xabarlar) {
    const belgi = sarlavhaBelgisi(x.icon, x.sarlavha)
    // O'qilmagani SO'Z bilan belgilanadi. Avval `•` va `·` ishlatilgan
    // edi — telefon ekranida ikkalasi bir xil ko'rinardi va farqi
    // umuman bilinmasdi.
    const yangi = x.oqilgan ? '' : ' — <i>yangi</i>'
    qatorlar.push(`${belgi}<b>${tgHimoyala(x.sarlavha)}</b>${yangi}`)
    if (x.matn) qatorlar.push(`<i>${tgHimoyala(qisqart(x.matn, 90))}</i>`)
    qatorlar.push(`<i>${vaqtFarqi(x.createdAt)}</i>`)
    qatorlar.push('')
  }

  return telegramYubor(chatId, qatorlar.join('\n').trim(), {
    havola: { matn: 'Hammasini ko\'rish', url: `${SAYT}/profil/bildirishnomalar` },
  })
}

/** "3 soat oldin" — aniq sana telefonda o'qishga noqulay */
function vaqtFarqi(sana) {
  const daqiqa = Math.floor((Date.now() - new Date(sana).getTime()) / 60000)
  if (daqiqa < 1) return 'hozirgina'
  if (daqiqa < 60) return `${daqiqa} daqiqa oldin`
  const soat = Math.floor(daqiqa / 60)
  if (soat < 24) return `${soat} soat oldin`
  return `${Math.floor(soat / 24)} kun oldin`
}

function qisqart(matn, uzunlik) {
  const t = String(matn).replace(/\s+/g, ' ').trim()
  return t.length > uzunlik ? `${t.slice(0, uzunlik - 1)}…` : t
}

async function holat({ chatId }) {
  const ulangan = await prisma.telegramUlanish.findUnique({
    where: { chatId },
    include: {
      user: {
        select: { fullName: true, username: true, coins: true, level_points: true },
      },
    },
  })

  if (!ulangan) return ulanmagan(chatId)

  const u = ulangan.user

  return telegramYubor(
    chatId,
    `<b>${tgHimoyala(u.fullName || u.username)}</b>\n` +
      `👛 Tanga: ${u.coins ?? 0}\n` +
      `⭐ Ball: ${u.level_points ?? 0}\n\n` +
      `Bildirishnomalar: ${ulangan.xabarlar ? 'yoqilgan' : 'o\'chirilgan'}`,
    { havola: { matn: 'Kabinetni ochish', url: `${SAYT}/profil` } }
  )
}

async function xabarlarniAlmashtir({ chatId }) {
  const ulangan = await prisma.telegramUlanish.findUnique({ where: { chatId } })
  if (!ulangan) return ulanmagan(chatId)

  const yangi = !ulangan.xabarlar
  await prisma.telegramUlanish.update({
    where: { chatId },
    data: { xabarlar: yangi },
  })

  return telegramYubor(
    chatId,
    yangi
      ? '🔔 Xabar oqimi yoqildi.'
      : '🔕 Xabar oqimi o\'chirildi. Ulanish saqlanib qoldi — qaytarish uchun yana /sozlama yozing.',
    { klaviatura: true }
  )
}

/**
 * Ulanishni uzish — TASDIQ TALAB QILADI.
 *
 * Avval bitta so'z yetardi va uzish darhol bajarilardi. Bu haqiqiy
 * muammoga aylandi: bot ulangan holatda /kod so'ralganda "uzish
 * uchun /uzish yozing" deb maslahat berardi va odam shuni bajarib,
 * ulanishini yo'qotardi — keyin "profil o'zidan o'zi chiqib ketdi"
 * bo'lib ko'rinardi.
 *
 * Tasdiq matni ATAYLAB uzunroq (`/uzish tasdiq`): tasodifan yozib
 * yuborib bo'lmaydi.
 */
async function uzish({ chatId, matn }) {
  const ulangan = await prisma.telegramUlanish.findUnique({ where: { chatId } })
  if (!ulangan) return ulanmagan(chatId)

  const tasdiqlandi = /^\/uzish(@\w+)?\s+tasdiq$/i.test(String(matn || '').trim())
  if (!tasdiqlandi) {
    return telegramYubor(
      chatId,
      '⚠️ <b>Ulanishni uzasizmi?</b>\n\n' +
        'Bildirishnomalar bu yerga kelmay qoladi va hisobni qaytadan ' +
        'ulash kerak bo\'ladi.\n\n' +
        'Rostdan uzmoqchi bo\'lsangiz, <code>/uzish tasdiq</code> deb yozing.\n\n' +
        'Faqat xabarlar bezovta qilayotgan bo\'lsa, ulanishni uzish shart emas — ' +
        '/sozlama yozing, oqim to\'xtaydi va ulanish saqlanadi.',
      { klaviatura: true }
    )
  }

  const ochirildi = await prisma.telegramUlanish.deleteMany({ where: { chatId } })
  if (ochirildi.count === 0) return ulanmagan(chatId)

  // Qolib ketgan ulash kodlari va kutilayotgan Telegram kirish tokenlarini darhol bekor qilamiz
  await Promise.all([
    prisma.telegramKod?.deleteMany?.({ where: { userId: ulangan.userId } })?.catch(() => {}),
    prisma.telegramBotKod?.deleteMany?.({ where: { chatId } })?.catch(() => {}),
    prisma.ilovaKirishKod
      ?.updateMany?.({
        where: {
          turi: 'telegram',
          holat: { in: ['kutilmoqda', 'jarayonda', 'tasdiqlangan'] },
          OR: [{ userId: ulangan.userId }, { chatId }],
        },
        data: { holat: 'bekor' },
      })
      ?.catch(() => {}),
  ])

  profilLogYoz({
    userId: ulangan.userId,
    toifa: 'xavfsizlik',
    amal: 'TELEGRAM_UZILDI',
    sarlavha: 'Telegram ulanishi uzildi',
    tafsilot: 'Botdagi /uzish buyrug‘i orqali',
    holat: 'ogohlantirish',
  }).catch(() => {})

  // UZILISH IZSIZ QOLMASIN. Ulanish yo'qolganda odam buni faqat
  // keyinroq, xabar kelmay qo'yganda sezardi va sababi noma'lum
  // bo'lardi ("o'zidan o'zi chiqib ketdi"). Endi kabinetda yozuv
  // qoladi. Bildirishnoma ulanish O'CHIRILGANDAN keyin yuboriladi —
  // aks holda ko'prik uni yana shu chatga jo'natardi.
  xabarYubor(ulangan.userId, {
    turi: 'tizim',
    icon: '✈️',
    sarlavha: 'Telegram ulanishi uzildi',
    matn: 'Bu botdagi /uzish buyrug\'i orqali bajarildi. Siz qilmagan bo\'lsangiz, hisobingiz xavfsizligini tekshiring.',
    havola: '/profil/telegram',
  }).catch(() => {})

  return telegramYubor(
    chatId,
    'Ulanish uzildi. Bildirishnomalar endi bu yerga kelmaydi.\n\n' +
      'Qaytadan ulash uchun /kod yozing yoki saytdan kod oling.',
    // Tugmalar ham olib tashlanadi: ulanmagan odamga ular ishlamaydi
    { klaviaturaniOchir: true }
  )
}

async function sertifikatlarRoyxati({ chatId }) {
  const ulangan = await prisma.telegramUlanish.findUnique({
    where: { chatId },
    select: { userId: true },
  })
  if (!ulangan) return ulanmagan(chatId)

  const sertifikatlar = await prisma.certificate.findMany({
    where: { userId: ulangan.userId },
    orderBy: { issuedAt: 'desc' },
    take: 10,
  })

  const { matn, reply_markup } = sertifikatRoyxatiXabari(sertifikatlar)
  return telegramYubor(
    chatId,
    matn,
    reply_markup
      ? { reply_markup }
      : { havola: { matn: '🎓 Profilimda ochish', url: `${SAYT}/profil/sertifikatlar` } }
  )
}

function yordam(p) {
  return telegramYubor(
    p.chatId,
    '<b>JDA KIMYO boti</b> — jdakimyo.uz ning rasmiy boti\n\n' +
      'Saytdagi bildirishnomalar va sertifikatlarni olish uchun <code>/kod</code> orqali hisobni ulang.\n\n' +
      '<b>Buyruqlar</b>\n' +
      '/kod — hisobni ulash uchun kod olish\n' +
      '/xabarlar — oxirgi bildirishnomalar\n' +
      '/sertifikatlar — rasmiy sertifikatlaringiz (PDF)\n' +
      '/holat — tanga, ball va sozlamalar\n' +
      '/ilova — mobil ilovani yuklab olish\n' +
      '/sozlama — xabar oqimini yoqish yoki o\'chirish\n' +
      '/uzish — hisobni uzish\n\n' +
      '<b>📑 PDF yaratish</b> (bepul)\n' +
      'Rasmlarni ketma-ket yuboring, keyin tugmani bosing.\n\n' +
      `Yangiliklar va darslar: <a href="${RASMIY_KANAL}">rasmiy kanal</a>\n` +
      'Saytni yozuv maydoni yonidagi <b>Platforma</b> tugmasi orqali oching.',
    // Havola MATN ichida, tugmada emas: /yordam ning ikkinchi vazifasi —
    // yo'qolgan klaviaturani qaytarish, u esa inline tugma bilan bir
    // xabarda bo'la olmaydi.
    { klaviatura: true }
  )
}

function ulanmagan(chatId) {
  return telegramYubor(
    chatId,
    '🔒 <b>Hisobingiz ulanmagan</b>\n\n' +
      'Bot xizmatlari jdakimyo.uz hisobiga bog\'langan holda ishlaydi.\n\n' +
      '<b>1.</b> Saytda ro\'yxatdan o\'ting (agar hisobingiz bo\'lmasa)\n' +
      '<b>2.</b> Shu yerga <code>/kod</code> deb yozing\n' +
      '<b>3.</b> Kodni saytdagi <b>Sozlamalar → Telegram</b> ga kiriting',
    {
      havolalar: [
        { matn: '🌐 Ro\'yxatdan o\'tish', url: `${SAYT}/register` },
        { matn: '🔗 Telegramni ulash', url: `${SAYT}/profil/telegram` },
      ],
    }
  )
}

// lib/ilova-kreativ-eslatma.js
// "Asabiy Tungi Mushuk" va faol kurs obunachilari uchun kreativ bildirishnoma shablonlari
// hamda sof filtr / tanlash funksiyalari (DB va web-push siz, tezkor unit-test uchun).
import { azolikFaolmi } from './ilova-daraxt.js'

export const ICON_URL = '/ilova/kurs/icon-192.png'
export const BADGE_URL = '/ilova/kurs/icon-192.png'
export const ASABIY_BANNER_URL = '/ilova/kurs/maskot-asabiy-banner.png'

/**
 * Kreativ "Asabiy Tungi Mushuk" va kurs motivatsion shablonlari.
 * Joylashtirgichlar: {ism}, {days}, {streak}, {mavzu}.
 */
export function xabarManzili(sabab) {
  if (sabab === 'top5_xavf') return { havola: '/ilova/reyting', tugma: 'Reytingni ko‘rish' }
  if (sabab === 'duel_chaqiruv') return { havola: '/ilova/duel', tugma: 'Duelni ochish' }
  if (sabab === 'qizil_mavzu' || sabab === 'test_elon') return { havola: '/ilova/testlar', tugma: 'Testlarni ochish' }
  return { havola: '/ilova', tugma: 'Ilovani ochish' }
}

export function xabargaRuxsat(user, sabab) {
  if (['test_elon', 'qizil_mavzu', 'top5_xavf'].includes(sabab)) {
    return user?.notificationSettings?.ilovaTestEslatma !== false
  }
  return kreativEslatmaYoqilganmi(user)
}

function shablon(sabab, kod, sarlavha, matn) {
  return { kod, sarlavha, matn, rasm: ICON_URL, ...xabarManzili(sabab) }
}

export const KREATIV_SHABLONLAR = {
  kechki_choy: [
    shablon('kechki_choy', 'kechki_choy_v0', 'Kechki savol', '{ism}, bugungi darsni bir jumlada qanday tushuntirgan bo‘lardingiz?'),
    shablon('kechki_choy', 'kechki_choy_v1', 'Formulalar', '{ism}, darsdagi bir formula uchun har bir belgining ma’nosini aytib ko‘ring.'),
    shablon('kechki_choy', 'kechki_choy_v2', 'Dars daftari', '{ism}, bugun tushunarsiz qolgan savolni daftarga yozib qo‘ying.'),
    shablon('kechki_choy', 'kechki_choy_v3', 'Kimyo atamalari', '{ism}, yangi atamaga o‘z so‘zingiz bilan ta’rif bering.'),
    shablon('kechki_choy', 'kechki_choy_v4', 'Mustaqil mashq', '{ism}, oldingi darsdagi misolni yechimga qaramay ishlab ko‘ring.'),
    shablon('kechki_choy', 'kechki_choy_v5', 'Mavzuni eslash', '{ism}, bugungi mavzuga kundalik hayotdan misol topa olasizmi?'),
    shablon('kechki_choy', 'kechki_choy_v6', 'Dars rejangiz', '{ism}, keyingi darsingizni yo‘lakda ko‘ring.'),
    shablon('kechki_choy', 'kechki_choy_v7', 'Kechki takrorlash', '{ism}, oldingi mavzu bo‘yicha qaydlaringizni ko‘zdan kechiring.'),
    shablon('kechki_choy', 'kechki_choy_1', 'Bugungi dars', '{ism}, oxirgi darsingizni qolgan joyidan davom ettirishingiz mumkin.'),
    shablon('kechki_choy', 'kechki_choy_2', 'Bugungi dars', '{ism}, bugun o‘rgangan bitta formulani yoddan yozib ko‘ring.'),
  ],
  asabiy_2_3kun: [
    shablon('asabiy_2_3kun', 'asabiy_2_3kun_v0', 'Kursga qaytish', '{ism}, avval oxirgi ko‘rgan darsingizni eslab ko‘ring.'),
    shablon('asabiy_2_3kun', 'asabiy_2_3kun_v1', 'Mustaqil o‘qish', '{ism}, darsdagi misollardan birini qayta yechib ko‘ring.'),
    shablon('asabiy_2_3kun', 'asabiy_2_3kun_v2', 'Dars yo‘lagi', '{ism}, qaysi bosqichda qolganingizni dars yo‘lagida ko‘rishingiz mumkin.'),
    shablon('asabiy_2_3kun', 'asabiy_2_3kun_v3', 'Mavzuni tanlash', '{ism}, qiziqtirgan mavzuingizni kurslar ro‘yxatidan toping.'),
    shablon('asabiy_2_3kun', 'asabiy_2_3kun_v4', 'Qisqa takrorlash', '{ism}, o‘zingizga tanish mavzudan boshlab ko‘ring.'),
    shablon('asabiy_2_3kun', 'asabiy_2_3kun_1', 'Darsni davom ettirish', '{ism}, oxirgi mavzuni takrorlashdan boshlashingiz mumkin.'),
    shablon('asabiy_2_3kun', 'asabiy_2_3kun_2', 'Darsni davom ettirish', '{ism}, darslar ro‘yxatidan o‘zingizga qulay mavzuni tanlang.'),
  ],
  dramatik_4plus: [
    shablon('dramatik_4plus', 'dramatik_4plus_v0', 'Darslar ro‘yxati', '{ism}, oxirgi o‘rgangan mavzuingizni tanlab, darsni davom ettiring.'),
    shablon('dramatik_4plus', 'dramatik_4plus_1', 'Kursdagi darslar', '{ism}, darslar yo‘lagidan oxirgi mavzuni topishingiz mumkin.'),
    shablon('dramatik_4plus', 'dramatik_4plus_2', 'Kursdagi darslar', '{ism}, oldingi darsni qayta ko‘rib, keyin yangi mavzuga o‘ting.'),
  ],
  seriya_xavf: [
    shablon('seriya_xavf', 'seriya_xavf_v0', 'Kunlik mashg‘ulot', '{ism}, keyingi mavzuga o‘tishdan oldin yozuvlaringizni tekshiring.'),
    shablon('seriya_xavf', 'seriya_xavf_1', 'O‘quv eslatmasi', '{ism}, bugungi mashg‘ulotingiz uchun qulay vaqt tanlang.'),
  ],
  qizil_mavzu: [
    shablon('qizil_mavzu', 'qizil_mavzu_1', 'Takrorlash uchun mavzu', '{ism}, «{mavzu}» mavzusini takrorlang. O‘tish shartlari test kartasida ko‘rsatilgan.'),
  ],
  ertalab_motiv: [
    shablon('ertalab_motiv', 'ertalab_motiv_v0', 'Bugungi mavzu', '{ism}, dars oldidan bilmoqchi bo‘lgan savolingizni yozib qo‘ying.'),
    shablon('ertalab_motiv', 'ertalab_motiv_v1', 'O‘quv rejasi', '{ism}, bugun bitta mavzuni tanlab, unga vaqt ajrating.'),
    shablon('ertalab_motiv', 'ertalab_motiv_1', 'Bugungi reja', '{ism}, bugun qaysi mavzuni o‘rganasiz? Darslar ro‘yxatidan tanlang.'),
    shablon('ertalab_motiv', 'ertalab_motiv_2', 'Bugungi reja', '{ism}, kechagi mavzudan uchta asosiy tushunchani eslab ko‘ring.'),
  ],
  top5_xavf: [
    shablon('top5_xavf', 'top5_xavf_v0', 'Kurs natijalari', '{ism}, mavzu natijalari va umumiy kurs XP sini alohida ko‘rishingiz mumkin.'),
    shablon('top5_xavf', 'top5_xavf_v1', 'TOP-5', '{ism}, reytingda mavzuni tanlab, joriy natijalarni ko‘ring.'),
    shablon('top5_xavf', 'top5_xavf_1', 'Mavzu reytingi', '{ism}, joriy o‘rningiz va mukofot holatini reytingda ko‘ring.'),
  ],
  duel_chaqiruv: [
    shablon('duel_chaqiruv', 'duel_chaqiruv_1', 'Kimyo dueli', '{ism}, kursdoshingiz bilan beshta savolda bilimingizni sinab ko‘ring.'),
  ],
  test_elon: [
    shablon('test_elon', 'test_elon_1', 'Mavzu testlari', '{ism}, mavjud testlar va ularning ochilish shartlarini ko‘ring.'),
  ],
}

export function foydalanuvchiIsminiOl(user) {
  const toliq = String(user?.fullName || '').trim()
  if (toliq) {
    return toliq.split(/\s+/)[0].slice(0, 28)
  }
  const u = String(user?.username || '').trim()
  return u ? `@${u}` : 'Chempion'
}

export function kreativEslatmaYoqilganmi(user) {
  const soz = user?.notificationSettings
  if (soz && typeof soz === 'object' && soz.ilovaKreativEslatma === false) {
    return false
  }
  return true
}

/**
 * O'quvchining haqiqiy faol kurs a'zosi ekanligini tekshiradi.
 */
export function obunachiFaolmi(azoliklar = [], { hozir = new Date(), faqatPullik = false } = {}) {
  if (!Array.isArray(azoliklar) || azoliklar.length === 0) return false
  return azoliklar.some((a) => {
    if (!azolikFaolmi(a, hozir)) return false
    if (faqatPullik && a.manba === 'trial') return false
    return Boolean(a?.kurs ? a.kurs.faol !== false : true)
  })
}

export function matnniToldir(shablon, { ism = 'Chempion', days = 1, streak = 1, mavzu = 'Kimyo' } = {}) {
  const tozaIsm = String(ism || 'Chempion').trim().slice(0, 60)
  const tozaDays = String(Math.max(1, Number(days) || 1))
  const tozaStreak = String(Math.max(0, Number(streak) || 0))
  const tozaMavzu = String(mavzu || 'Kimyo').trim().slice(0, 60)
  return String(shablon || '')
    .replace(/\{ism\}/g, () => tozaIsm)
    .replace(/\{days\}/g, () => tozaDays)
    .replace(/\{streak\}/g, () => tozaStreak)
    .replace(/\{mavzu\}/g, () => tozaMavzu)
}

/**
 * Bir xil hazil ketma-ket ikki kun takrorlanmasligi uchun deterministik + xilma-xil tanlov.
 */
export function kreativShablonTanla(sabab, { oxirgiKod = null, urug = 0 } = {}) {
  const royxat = KREATIV_SHABLONLAR[sabab] || KREATIV_SHABLONLAR.kechki_choy
  const nomzodlar = royxat.length > 1 && oxirgiKod
    ? royxat.filter((s) => s.kod !== oxirgiKod)
    : royxat
  const tanlov = nomzodlar[Math.abs(Number(urug) || 0) % nomzodlar.length]
  return tanlov || royxat[0]
}

/**
 * O'quvchining kirmagan kunlari, seriyasi va vaqtiga qarab eng mos ssenariyni aniqlaydi.
 */
export function kunlikKreativSababAniqlash({
  vaqtTuri = 'kechki', // 'ertalab' | 'kechki'
  kirmaganKun = 1,
  qizilMavzuNomi = null,
  streak = 0,
}) {
  if (vaqtTuri === 'ertalab') {
    if (qizilMavzuNomi) return 'qizil_mavzu'
    return 'ertalab_motiv'
  }
  if (kirmaganKun >= 4) return 'dramatik_4plus'
  if (kirmaganKun >= 2) return 'asabiy_2_3kun'
  if (qizilMavzuNomi) return 'qizil_mavzu'
  if (Number(streak) >= 3) return 'seriya_xavf'
  return 'kechki_choy'
}

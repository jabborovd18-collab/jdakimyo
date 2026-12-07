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
export const KREATIV_SHABLONLAR = {
  kechki_choy: [
    {
      kod: 'choy_kutish',
      sarlavha: 'Tungi Mushuk biroz xafa...',
      matn: '{ism}, choyingizni ichib bo‘lgan bo‘lsangiz, darsni ham qiling! Laboratoriya stolida kutaverib kolbam sovib qoldi.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Darsga qaytish',
    },
    {
      kod: 'choynak_sovudi',
      sarlavha: 'Choynak sovudi, seriya xavfda!',
      matn: '{ism}, bugun hali 1 ta ham mavzu ko‘rmadingiz. Kiring, 5 daqiqalik mashq bilan Tungi Mushukning kayfiyatini ko‘taring!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Mashq boshlash',
    },
    {
      kod: 'oshqozon_miya',
      sarlavha: 'Endi miyaga ham reaktiv quyamizmi?',
      matn: 'Choy-non tugagan bo‘lsa kerak, {ism}? 1 ta test yechsangiz {streak}-kunlik seriyangiz yonib turaveradi!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Testni ochish',
    },
    {
      kod: 'telefon_hazil',
      sarlavha: 'Laboratoriyada sizni qidiryapti...',
      matn: 'Telefonda boshqa ishlarni ko‘rish yaxshi-yu, lekin {ism}ning kimyo darsi ham kutib yotibdi!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Ilovani ochish',
    },
    {
      kod: 'serial_pult',
      sarlavha: 'Kechki serialdan ham qiziq joyi bor',
      matn: '{ism}, seriallar tugaydi, lekin bugungi kimyo darsi tugamasdan qoldi! Tungi Mushuk pultni yashirib qo‘ydi — kirib 1 ta test yeching.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Testga kirish',
    },
    {
      kod: 'palov_uyqu',
      sarlavha: 'Palovdan keyingi uyqu bosdimi?',
      matn: 'Oshqozon dam olyapti, ko‘zlar yumilyapti, bilaman, {ism}... Lekin atigi 5 daqiqa audio yoki video — keyin bemalol uxlaysiz!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: '5 daqiqaga kirish',
    },
    {
      kod: 'choy_formula',
      sarlavha: 'Choyni ho‘plab, formulani unutdingiz',
      matn: '{ism}, choyingiz shirin bo‘lgandir-a? Endi bitta masalani ham shunday maza qilib yechib qo‘ysak — Tungi Mushuk kechiradi.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Masala ochish',
    },
    {
      kod: 'entropiya',
      sarlavha: 'Entropiya oshib ketyapti!',
      matn: '{ism}, miyangizdagi kechagi bilimlar tartibsizlikka (entropiyaga) uchrab tarqalib ketyapti! Darrov 10 ta savol bilan tartibga soling.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Tartibga solish',
    },
    {
      kod: 'katalizator',
      sarlavha: 'Katalizator kerakmi?',
      matn: 'Reaksiya boshlanmay turib qoldi, {ism}! Tungi Mushuk o‘zi katalizator bo‘lib kutib turibdi — kirib aktivlanish energiyasini bering.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Reaksiyani yoqish',
    },
    {
      kod: 'ph_nordon',
      sarlavha: 'pH darajam nordonlashib ketdi!',
      matn: '{ism} kirmagani uchun kayfiyatim pH = 1 ga tushib ketdi... Kiring, bitta 80%+ natija bilan meni neytrallab qo‘ying!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Neytrallash',
    },
  ],
  asabiy_2_3kun: [
    {
      kod: 'asabiy_qosh',
      sarlavha: 'Tungi Mushuk qovoq uyib o‘tiribdi',
      matn: '{days} kun bo‘ldi ko‘rinmaysiz, {ism}! Reaktivlarim chang bosib ketdi — kirib bitta dars yoki test ochmasangiz bo‘lmaydi.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Qaytish',
    },
    {
      kod: 'asabiy_qizillar',
      sarlavha: 'Qizil mavzular bayram qilyapti!',
      matn: '{ism}, siz {days} kun yo‘q bo‘lganingizga formulalar sizni unutishni boshladi. Bugun qisqa mashq qilamiz!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Formulalarni tiklash',
    },
    {
      kod: 'asabiy_choy_sabr',
      sarlavha: 'Choy ham tugadi, sabr ham!',
      matn: '{ism}, {days} kunlik tanaffus yetar! Bugun bitta video yoki 10 ta savol bilan qayting — xalatni kiying.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Video ko‘rish',
    },
    {
      kod: 'oltin_xp',
      sarlavha: 'Oltin XP’lar zerikib qoldi',
      matn: 'Siz kecha yig‘gan XP’lar chang bosib yotibdi, {ism}. Bugun ustiga yana ozgina qo‘shmasak, qizil mavzular zang bosadi!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'XP yig‘ish',
    },
    {
      kod: 'qora_nuqta',
      sarlavha: 'Ro‘yxatda qora nuqta qo‘yyapman',
      matn: '{days} kun bo‘ldi laboratoriya eshigini ochmaysiz, {ism}! Tungi Mushuk daftariga qora nuqta tushmasidan hoziroq kiring.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Daftar ochish',
    },
    {
      kod: 'kozoynak_kutish',
      sarlavha: 'Ko‘zoynakni yechib qarab turibman',
      matn: '{ism}, men endi kulmayapman — himoya ko‘zoynakni ko‘zga tushirib, eshik oldida kutib o‘tiribman. Bitta video ko‘rmasangiz qo‘ymayman!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Videoni ochish',
    },
    {
      kod: 'xafa_reaktivlar',
      sarlavha: 'Sizdan xafa bo‘lgan reaktivlar',
      matn: '{ism} ketib qoldi deb laboratoriyadagi probirkalar ham teskari qarab oldi. {days} kunlik tanaffus yetar — kirib yarashtirib qo‘ying!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Yarashtirish',
    },
  ],
  dramatik_4plus: [
    {
      kod: 'haykal_mushuk',
      sarlavha: 'Laboratoriyada favqulodda holat!',
      matn: 'Men endi mushuk emas, {days} kundan beri {ism}ni kutayotgan haykalga aylandim... Bitta urinish bilan jonlantiring!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Mushukni qutqarish',
    },
    {
      kod: 'choyxona_elon',
      sarlavha: 'Kolbalarni yig‘ishtiryapman...',
      matn: '{ism}, agar bugun ham kirmasangiz, oq xalatni yechib choyxonaga chiqib ketaman! Atigi 10 daqiqaga kiring!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: '10 daqiqalik dars',
    },
    {
      kod: 'ustoz_kutgan',
      sarlavha: 'Ustozingiz kutgan natija',
      matn: '{ism}, oxirgi {days} kun bo‘sh qoldi. Bugun bitta video yoki masala bilan “men hali o‘yindaman” deb ko‘rsatib qo‘ying!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'O‘yinga qaytish',
    },
  ],
  seriya_xavf: [
    {
      kod: 'soat_tun_seriya',
      sarlavha: 'Soat 00:00 gacha vaqt qoldi!',
      matn: '{ism}, {streak}-kunlik seriyangiz bugun tunda kuyib ketishi mumkin! 3 daqiqa kirib bitta mashqni yoping — seriyani saqlab qoling!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Seriyani saqlash',
    },
    {
      kod: 'kecha_olov',
      sarlavha: 'Kecha yongan olov o‘chmasin',
      matn: '{streak} kunlik mehnatingizni bir kunlik erinchoqlikka berib qo‘ymang, {ism}. Bitta kichik qadam — seriya davom etadi!',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Davom ettirish',
    },
  ],
  qizil_mavzu: [
    {
      kod: 'qizil_kartochka',
      sarlavha: 'Qizil mavzu chaqiryapti!',
      matn: '{ism}, "{mavzu}" mavzusi qizarib qarab turibdi! Bitta 80%+ natija olsangiz darhol yashilga aylanadi.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Qizilni tozalash',
    },
  ],
  ertalab_motiv: [
    {
      kod: 'tonggi_reaktiv',
      sarlavha: 'Xayrli tong! Tonggi reaktiv tayyor',
      matn: 'Bugun atigi 10 daqiqa vaqt ajrating, {ism} — {streak}-kunlik seriyangizni saqlab qoling!',
      havola: '/ilova/kurs',
      rasm: null,
      tugma: 'Darsni boshlash',
    },
    {
      kod: 'ertalab_qahramon',
      sarlavha: 'Boshqalar hali uyg‘onmasidan...',
      matn: '{ism}, tongda qilingan 1 ta dars kun bo‘yi kayfiyatni ko‘taradi. Birinchi testni yopib qo‘yaylik!',
      havola: '/ilova/kurs',
      rasm: null,
      tugma: 'Testga kirish',
    },
    {
      kod: 'imtihon_1_ball',
      sarlavha: 'Bugungi 15 daqiqa — imtihondagi 1 ball',
      matn: '{ism}, hozir boshqalar charchadim deb telefon titkilayotganda, siz 1 ta mavzuni yopsangiz — Milliy sertifikatdagi A+ ga 1 qadam yaqinlashasiz.',
      havola: '/ilova/kurs',
      rasm: null,
      tugma: 'Maqsad sari',
    },
    {
      kod: 'ota_ona_faxr',
      sarlavha: 'Ota-onangiz faxrlanadigan natija',
      matn: 'Kichik dangasalikni yengish qiyin, lekin natija chiqqanda ko‘zingizdagi quvonch hammasi arzishini ko‘rsatadi, {ism}. Boshladik!',
      havola: '/ilova/kurs',
      rasm: null,
      tugma: 'Boshlash',
    },
  ],
  top5_xavf: [
    {
      kod: 'top5_ogoh',
      sarlavha: 'TOP-5 o‘rningiz xavf ostida!',
      matn: '{ism}, kursdoshlaringiz yangi testlardan ball yig‘ib TOP-5 reytingda yaqinlashmoqda. Keyingi mavzu testi yoki 1v1 duel bilan o‘rningizni mustahkamlang.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'O‘rinni saqlash',
    },
    {
      kod: 'ortdan_kelayapti',
      sarlavha: 'Reytingda raqobat kuchaydi',
      matn: '{ism}, boshqa ishtirokchilar bugungi topshiriqlarni yakunlab umumiy XP bo‘yicha yaqinlashdi. Yangi dars yoki duelda faol qatnashing.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Reytingni himoya qilish',
    },
    {
      kod: 'top5_chiqib_ketish',
      sarlavha: '24 soatlik reyting nazorati',
      matn: '{ism}, umumiy kurs reytingida yetakchilar safini saqlash uchun navbatdagi yangi mavzu testining 1-urinishini o‘z vaqtida ishlang.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Testlarga o‘tish',
    },
  ],
  duel_chaqiruv: [
    {
      kod: 'jda_duel_chaqiruv',
      sarlavha: '1v1 Kimyo Dueliga taklif',
      matn: 'Bilimingizni sinashga tayyormisiz, {ism}? 1v1 Duelda 5 ta tezkor savol — bor-yo‘g‘i 2 daqiqada kursdoshlar bilan bellashib +15 XP oling.',
      havola: '/ilova/kurs',
      rasm: ASABIY_BANNER_URL,
      tugma: 'Duelni boshlash',
    },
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
  const tozaStreak = String(Math.max(1, Number(streak) || 1))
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

// lib/ilova-zanjir.js
// Avtomatik dars o'zlashtirish zanjiri (1-bosqich: Video + PDF -> 2-bosqich: Quiz 3x >= 80% + Masala),
// hamda KursSavolBank dan tasodifiy savollar tanlash.
import { randomInt } from 'node:crypto'
import { testDarsRaqaminiAjrat } from './ilova-video.js'

function tasodifiyAralashtir(massiv) {
  const nusxa = [...massiv]
  for (let i = nusxa.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1)
    ;[nusxa[i], nusxa[j]] = [nusxa[j], nusxa[i]]
  }
  return nusxa
}

/**
 * Yakunlangan urinishlar ketma-ketligida otishFoiz (>=80%) necha marta ketma-ket
 * bajarilganini hisoblaydi (`maxKetmaKet` eng yuqori seriyani saqlab qoladi).
 */
export function ketmaKetOtdiHisobla(urinishlar = [], otishFoiz = 80, hozir = new Date()) {
  const nowMs = hozir instanceof Date ? hozir.getTime() : new Date(hozir).getTime()
  const tartibli = [...urinishlar]
    .filter((u) => {
      if (!u) return false
      if (u.holat === 'yakunlandi') return true
      // Agar muddati o'tib ketgan tashlab ketilgan urinish bo'lsa, muvaffaqiyatsiz (0%) sifatida zanjirni uzadi
      if (u.holat === 'jarayonda' && u.boshlanganVaqt) {
        const limitMs = Math.max(60, Math.min(240, Number(u.vaqtDaqiqa) || 20) * 60) * 1000
        return nowMs > new Date(u.boshlanganVaqt).getTime() + limitMs + 60_000
      }
      return false
    })
    .sort((a, b) => (Number(a.urinishRaqami) || 0) - (Number(b.urinishRaqami) || 0) || new Date(a.yakunlanganVaqt || a.boshlanganVaqt).getTime() - new Date(b.yakunlanganVaqt || b.boshlanganVaqt).getTime())

  let joriy = 0
  let max = 0
  for (const u of tartibli) {
    if (u.holat === 'yakunlandi' && Number(u.foiz || 0) >= otishFoiz) {
      joriy += 1
      if (joriy > max) max = joriy
    } else {
      joriy = 0
    }
  }

  return {
    joriyKetmaKet: joriy,
    maxKetmaKet: max,
    jamiUrinishlar: tartibli.length,
  }
}

export const DINAMIK_SAVOL_TANLOVLARI = [10, 15, 20]

/**
 * Dinamik bepul test banki uchun foydalanuvchiga ko‘rsatiladigan savol soni variantlari:
 * - >= 20 ta savol: [10, 15, 20]
 * - 15..19 ta savol: [10, 15]
 * - 10..14 ta savol: [10]
 * - 1..9 ta savol: [N] ("Barchasi")
 */
export function dinamikSavolVariantlari(jamiBazaSoni) {
  const jami = Math.max(0, Math.floor(Number(jamiBazaSoni) || 0))
  if (jami <= 0) return []
  if (jami < DINAMIK_SAVOL_TANLOVLARI[0]) return [jami]
  return DINAMIK_SAVOL_TANLOVLARI.filter((n) => n <= jami)
}

/**
 * Mijoz yuborgan savolSoni ni xavfsiz ruxsat etilgan qiymatga (10/15/20 yoki <10 da barchasiga) keltiradi.
 */
export function dinamikSavolSoniniNormalla({ sorovSoni = null, jamiBazaSoni = 0, sukutSoni = 10 } = {}) {
  const variantlar = dinamikSavolVariantlari(jamiBazaSoni)
  if (variantlar.length === 0) return 0
  const sorov = Number(sorovSoni)
  if (Number.isInteger(sorov) && variantlar.includes(sorov)) {
    return sorov
  }
  const sukut = Number(sukutSoni)
  if (Number.isInteger(sukut) && variantlar.includes(sukut)) {
    return sukut
  }
  return variantlar[0]
}

/**
 * Urinish uchun amaldagi vaqt chegarasini (daqiqada) hisoblaydi:
 * - Dinamik bepul sinf/abituriyent testlarida har savolga 1 daqiqa (10/15/20 -> 10/15/20 daqiqa, <10 bank -> N daqiqa).
 * - Mavjud pullik kurs testlari va kichik statik testlarda test.vaqtDaqiqa saqlanadi.
 */
export function urinishVaqtDaqiqaOl(test, urinish = null) {
  const bepul = test?.testTuri === 'sinf' || test?.testTuri === 'abituriyent'
  const bankli = (Number(test?.savolBankDanSoni) || 0) > 0
  const jami = Number(urinish?.jamiSavollar) || 0
  if (bepul && bankli && jami > 0) {
    return Math.max(1, Math.min(180, jami))
  }
  const bazaSoni = Math.max(Number(test?.savollarSoni) || 0, Array.isArray(test?.savollar) ? test.savollar.length : 0)
  if (bepul && bazaSoni >= 10 && jami >= 10 && jami <= 20) {
    return jami
  }
  return Math.max(1, Number(test?.vaqtDaqiqa) || 20)
}

/**
 * KursSavolBank dan test urinishi uchun savollar ro‘yxatini tuzadi.
 * avvalgiUrinishlar (yoki avvalgiSavolIdlar) berilsa, avval o‘quvchi hali ko‘rmagan
 * savollar tanlanadi; bank to‘liq aylangach eng kam va eng oldin ko‘rilganlar ustun bo‘ladi.
 */
export function savolBankidanTanla({
  savollar = [],
  soni = 10,
  aralashtir = true,
  avvalgiUrinishlar = [],
  avvalgiSavolIdlar = [],
}) {
  if (!Array.isArray(savollar) || savollar.length === 0) return []
  const chegara = Math.max(1, Math.min(savollar.length, Number(soni) || savollar.length))

  const sanoqMap = new Map()
  const oxirgiIndeksMap = new Map()

  const qaydEt = (id, urinishIdx) => {
    const kalit = String(id || '').trim()
    if (!kalit) return
    sanoqMap.set(kalit, (sanoqMap.get(kalit) || 0) + 1)
    oxirgiIndeksMap.set(kalit, urinishIdx)
  }

  if (Array.isArray(avvalgiUrinishlar) && avvalgiUrinishlar.length > 0) {
    avvalgiUrinishlar.forEach((u, idx) => {
      const tartib = Array.isArray(u) ? u : Array.isArray(u?.savolTartibi) ? u.savolTartibi : []
      for (const id of tartib) qaydEt(id, idx)
    })
  } else if (Array.isArray(avvalgiSavolIdlar) && avvalgiSavolIdlar.length > 0) {
    for (const id of avvalgiSavolIdlar) qaydEt(id, 0)
  }

  let tanlangan
  if (sanoqMap.size === 0) {
    const manba = aralashtir ? tasodifiyAralashtir(savollar) : [...savollar]
    tanlangan = manba.slice(0, chegara)
  } else {
    // Avval ko‘rilish soni (0 -> 1 -> 2 ...), keyin eng oldin ko‘rilgan urinish indeksi bo‘yicha guruhlaymiz
    const guruhlar = new Map()
    for (const s of savollar) {
      const id = String(s?.id || '').trim()
      const sanoq = id ? sanoqMap.get(id) || 0 : 0
      const oxirgiIdx = id && oxirgiIndeksMap.has(id) ? oxirgiIndeksMap.get(id) : -1
      const kalit = `${sanoq}:${oxirgiIdx}`
      if (!guruhlar.has(kalit)) guruhlar.set(kalit, { sanoq, oxirgiIdx, list: [] })
      guruhlar.get(kalit).list.push(s)
    }
    const tartibliGuruhlar = [...guruhlar.values()].sort(
      (a, b) => a.sanoq - b.sanoq || a.oxirgiIdx - b.oxirgiIdx,
    )
    const yigilgan = []
    for (const g of tartibliGuruhlar) {
      const qism = aralashtir ? tasodifiyAralashtir(g.list) : g.list
      for (const s of qism) {
        yigilgan.push(s)
        if (yigilgan.length >= chegara) break
      }
      if (yigilgan.length >= chegara) break
    }
    tanlangan = aralashtir ? tasodifiyAralashtir(yigilgan) : yigilgan
  }

  return tanlangan.map((s, idx) => ({
    id: s.id || `sb_${idx + 1}`,
    matn: s.matn,
    rasmUrl: s.rasmUrl || null,
    variantlar: Array.isArray(s.variantlar) ? s.variantlar : [],
    togriId: s.togriId,
    izoh: s.izoh || null,
  }))
}

/**
 * Kursdagi barcha darslarni (1..N) guruhlab, har bir dars uchun 1-bosqich (Video+PDF),
 * 2-bosqich (Quiz 3x >= 80%) va keyingi darsning ochilish holatini hisoblaydi.
 */
export function darsZanjiriniHisobla({
  kurs,
  videolar = [],
  qollanmalar = [],
  testlar = [],
  masalaToplamlar = [],
  videoKorishMap = {},
  qollanmaOqishMap = {},
  testUrinishMap = {},
  masalaTopshiriqMap = {},
  sinovDarsChegarasi = null,
  adminmi = false,
}) {
  const otishFoiz = Number(kurs?.otishFoiz) || 80
  const kerakliSoni = Math.max(1, Number(kurs?.quizKetmaKetSoni) || 3)
  const ketmaKetRejim = Boolean(kurs?.ketmaKet)

  const alohidaMasalaIdsByDars = new Map()
  for (const m of masalaToplamlar) {
    if (m.kursId !== kurs.id || !m.alohidaDars) continue
    const r = Number(m.darsRaqam) || 0
    if (!alohidaMasalaIdsByDars.has(r)) alohidaMasalaIdsByDars.set(r, [])
    alohidaMasalaIdsByDars.get(r).push(m.id)
  }

  const darsMap = new Map()
  const olish = (darsRaqam, { masalaToplam = null } = {}) => {
    const r = Number(darsRaqam) || 0
    const masalaDarsmi = Boolean(masalaToplam)
    const ixtiyoriy = Boolean(masalaToplam && (/maxsus/i.test(masalaToplam.nomi || '') || masalaToplam.majburiy === false))
    const kalit = masalaDarsmi ? `m:${r}:${masalaToplam.id}` : `d:${r}`
    if (!darsMap.has(kalit)) {
      darsMap.set(kalit, {
        kalit,
        darsRaqam: r,
        masalaDarsmi,
        alohidaDars: masalaDarsmi,
        ixtiyoriy,
        raqamBelgi: masalaDarsmi
          ? r > 0
            ? /maxsus/i.test(masalaToplam.nomi || '')
              ? `${r}★`
              : `${r}+`
            : '★'
          : r > 0
            ? String(r)
            : '★',
        tartibIndeks: Number(masalaToplam?.tartib) || 0,
        nomi: masalaDarsmi
          ? masalaToplam.nomi
          : r > 0
            ? `${r}-dars`
            : 'Umumiy materiallar',
        videolar: [],
        qollanmalar: [],
        testlar: [],
        masalalar: [],
      })
    }
    return darsMap.get(kalit)
  }

  for (const m of masalaToplamlar) {
    if (m.kursId !== kurs.id) continue
    const r = Number(m.darsRaqam) || 0
    const g = m.alohidaDars ? olish(r, { masalaToplam: m }) : olish(r)
    const top = masalaTopshiriqMap[m.id] || null
    g.masalalar.push({
      id: m.id,
      nomi: m.nomi,
      alohidaDars: Boolean(m.alohidaDars),
      masalaSoni: m.masalaSoni || 30,
      yashilMin: m.yashilMin ?? 26,
      majburiy: Boolean(m.majburiy),
      yashilSoni: top?.yashilSoni || 0,
      holat: top?.holat || null,
      tekshirilmoqda: top?.holat === 'tekshirilmoqda',
      tugallandi: Boolean(top?.otdi),
      zanjirOtdi: Boolean(top?.otdi || top?.avvalOtdi || top?.providerMeta?.avvalOtdi),
    })
  }

  for (const v of videolar) {
    if (v.kursId !== kurs.id) continue
    const r = Number(v.darsRaqam) || 0
    const vidObj = {
      id: v.id,
      nomi: v.nomi,
      bolim: v.bolim,
      turRaqami: v.turRaqami,
      manbaTuri: v.manbaTuri,
      davomiylikSoniya: v.davomiylikSoniya,
      holat: v.holat || 'faol',
      majburiy: Boolean(v.majburiyKorish || v.bolim === 'dars'),
      foiz: (videoKorishMap[v.id] || null)?.tugallandi
        ? 100
        : (videoKorishMap[v.id] || null)?.jamiSoniya > 0
          ? Math.min(99, Math.round(((Number(videoKorishMap[v.id]?.maxSoniya) || 0) / Number(videoKorishMap[v.id]?.jamiSoniya)) * 100))
          : (videoKorishMap[v.id] || null)?.foiz || 0,
      tugallandi: Boolean((videoKorishMap[v.id] || null)?.tugallandi),
    }
    const bogliqAlohidaIds = v.bolim === 'usul' ? alohidaMasalaIdsByDars.get(r) || [] : []
    if (bogliqAlohidaIds.length > 0) {
      const vMaxsusmi = /maxsus/i.test(v.nomi || '')
      const moslari = bogliqAlohidaIds.filter((mId) => {
        const g = darsMap.get(`m:${r}:${mId}`)
        return g && /maxsus/i.test(g.nomi || '') === vMaxsusmi
      })
      const maqsadIds = moslari.length > 0 ? moslari : bogliqAlohidaIds
      for (const mId of maqsadIds) {
        const g = darsMap.get(`m:${r}:${mId}`)
        if (g) g.videolar.push(vidObj)
      }
    } else {
      olish(r).videolar.push(vidObj)
    }
  }

  for (const q of qollanmalar) {
    if (q.kursId !== kurs.id) continue
    const r = Number(q.darsRaqam) || 0
    const g = olish(r)
    const oqish = qollanmaOqishMap[q.id] || null
    const korilganBetlar = Array.isArray(oqish?.korilganBetlar) ? oqish.korilganBetlar : []
    g.qollanmalar.push({
      id: q.id,
      nomi: q.nomi,
      tavsif: q.tavsif || null,
      betlarSoni: Math.max(1, Number(q.betlarSoni) || 1),
      minOqishSoniya: Math.max(15, Number(q.minOqishSoniya) || 120),
      majburiy: Boolean(q.majburiy),
      oxirgiBet: Number(oqish?.oxirgiBet) || 1,
      korilganBetlarSoni: korilganBetlar.length,
      yigilganSoniya: Number(oqish?.yigilganSoniya) || 0,
      tugallandi: Boolean(oqish?.tugallandi),
    })
  }

  for (const t of testlar) {
    if (t.kursId !== kurs.id) continue
    const r = (Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)) || 0
    const g = olish(r)
    const ur = (testUrinishMap[t.id] || []).map((u) => ({
      ...u,
      vaqtDaqiqa: u.vaqtDaqiqa ?? t.vaqtDaqiqa ?? 20,
    }))
    const seriya = ketmaKetOtdiHisobla(ur, otishFoiz)
    const quizOtdi = seriya.maxKetmaKet >= kerakliSoni
    const muddatiOtganYopiq =
      Boolean(t.tugashVaqti && new Date(t.tugashVaqti).getTime() <= Date.now()) ||
      t.holat === 'yopiq'
    g.testlar.push({
      id: t.id,
      nomi: t.nomi,
      mavzuNomi: t.mavzuNomi,
      savollarSoni: t.savolBankDanSoni > 0 ? t.savolBankDanSoni : t.savollarSoni,
      otishFoiz,
      kerakliSoni,
      joriyKetmaKet: seriya.joriyKetmaKet,
      maxKetmaKet: seriya.maxKetmaKet,
      muddatiOtganYopiq,
      tugallandi: quizOtdi,
      kalitYopiq: !adminmi && ketmaKetRejim && !quizOtdi,
    })
  }

  const tartibli = [...darsMap.values()].sort((a, b) => {
    if (a.darsRaqam === 0 && b.darsRaqam === 0) return (a.masalaDarsmi ? 1 : 0) - (b.masalaDarsmi ? 1 : 0)
    if (a.darsRaqam === 0) return 1
    if (b.darsRaqam === 0) return -1
    if (a.darsRaqam !== b.darsRaqam) return a.darsRaqam - b.darsRaqam
    if (a.masalaDarsmi !== b.masalaDarsmi) return a.masalaDarsmi ? 1 : -1
    return (a.tartibIndeks || 0) - (b.tartibIndeks || 0)
  })

  let oldingiDarsTugadimi = true
  const boshlangichDarsRaqam = tartibli.find((x) => !x.masalaDarsmi && x.darsRaqam > 0)?.darsRaqam || 1
  return tartibli.map((d, idx) => {
    const majVideolar = d.videolar.filter((v) => v.majburiy)
    const majQollanmalar = d.qollanmalar.filter((q) => q.majburiy)
    const majMasalalar = d.masalalar.filter((m) => m.majburiy)
    const ixtiyoriyDars = Boolean(
      d.ixtiyoriy ||
        (d.masalaDarsmi &&
          ((d.masalalar.length > 0 && d.masalalar.every((m) => !m.majburiy)) || /maxsus/i.test(d.nomi || ''))),
    )
    const videoTugadi = majVideolar.length === 0 || majVideolar.every((v) => v.tugallandi)
    const pdfTugadi = majQollanmalar.length === 0 || majQollanmalar.every((q) => q.tugallandi)
    const bosqich1Tugadi = videoTugadi && pdfTugadi

    const aktivTestlar = d.testlar.filter((t) => !t.muddatiOtganYopiq)
    const quizTugadi = aktivTestlar.length === 0 || aktivTestlar.every((t) => t.tugallandi)
    const masalaTugadi = majMasalalar.length === 0 || majMasalalar.every((m) => m.tugallandi)
    const masalaZanjirOtdi =
      ixtiyoriyDars || majMasalalar.length === 0 || majMasalalar.every((m) => m.tugallandi || m.zanjirOtdi)
    const bosqich2Tugadi = quizTugadi && masalaTugadi
    const zanjirBosqich2Otdi = ixtiyoriyDars || (quizTugadi && masalaZanjirOtdi)

    const nisbiyDarsRaqam =
      d.darsRaqam <= 0
        ? 0
        : boshlangichDarsRaqam > 1
          ? d.darsRaqam - boshlangichDarsRaqam + 1
          : d.darsRaqam
    // Sinov chegarasi: 1-chorakda absolyut dars raqami (1..N), 2+-chorakda esa chorak boshiga nisbatan (masalan 16..18)
    const sinovBlok =
      !adminmi &&
      sinovDarsChegarasi != null &&
      (d.darsRaqam <= 0 || nisbiyDarsRaqam > Number(sinovDarsChegarasi))
    const ketmaKetBlok =
      !adminmi &&
      ketmaKetRejim &&
      idx > 0 &&
      !oldingiDarsTugadimi

    const ochiq = adminmi || (!sinovBlok && !ketmaKetBlok)
    const qulfSababi = sinovBlok
      ? 'sinov_chegara'
      : ketmaKetBlok
        ? 'oldingi_dars_tugallanmagan'
        : null

    const darsTugadi = ixtiyoriyDars
      ? d.masalalar.length > 0 && d.masalalar.every((m) => m.tugallandi)
      : bosqich1Tugadi && bosqich2Tugadi
    if (!ixtiyoriyDars && (d.darsRaqam > 0 || ketmaKetRejim)) {
      oldingiDarsTugadimi = oldingiDarsTugadimi && bosqich1Tugadi && zanjirBosqich2Otdi
    }

    return {
      ...d,
      ixtiyoriy: ixtiyoriyDars,
      ochiq,
      qulfSababi,
      bosqich1: {
        tugadi: bosqich1Tugadi,
        videoTugadi,
        pdfTugadi,
      },
      bosqich2: {
        tugadi: bosqich2Tugadi,
        otishFoiz,
        kerakliSoni,
      },
      tugallandi: darsTugadi,
    }
  })
}

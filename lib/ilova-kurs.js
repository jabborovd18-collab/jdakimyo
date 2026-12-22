// lib/ilova-kurs.js
// JDA Kimyo (/ilova/kurs) kurs ilovasi uchun sof (DB siz) domen qoidalari:
// test normalizatsiyasi, xavfsiz tartiblash, server baholash,
// yakunlanganVaqt + 24 soat TOP-5 kesim hisobi va CSV eksport.
import { randomInt } from 'node:crypto'
import { xavfsizPublicHavola } from './xavfsiz.js'

export const ILOVA_BOSHLANGICH_XP = 20
export const OZLASHTIRISH_FOIZ = 80
export const OZLASHTIRISH_BONUS_XP = 10
export const QIZIL_URINISH_CHEGARA = 3
export const TOP5_MUKOFOTLAR = [100, 80, 60, 40, 20]
export const YIGIRMA_TORT_SOAT_MS = 24 * 60 * 60 * 1000

export const DUEL_SAVOL_SONI = 10
export const DUEL_SAVOL_SONIYA = 45
export const DUEL_GOLIB_XP = 15
export const DUEL_KUNLIK_XP_LIMIT = 3

export const ILOVA_ROBOTS_SARLAVHA = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
}

export const SUKUT_REKLAMA = {
  reklamaSarlavha: 'JDA Kimyo — Yopiq Kurs Ilovasi',
  reklamaMatn:
    "Mavzulashtirilgan kimyo testlari, jonli 24 soatlik TOP-5 musobaqasi va o'qituvchining tezkor axborot markazi — barchasi bitta ilovada.",
  afzalliklar: [
    'Har bir yakunlangan mavzu testi uchun +20 XP (sayt reytingiga ham qo‘shiladi)',
    'Testni yechganingizdan 24 soat o‘tib 1–5-o‘rinlarda qolsangiz +100 XP gacha bonus',
    'Yangi testlar, dars jadvallari va materiallar uchun alohida Axborot markazi',
    'iPhone va Android bosh ekraniga ilova sifatida o‘rnatish',
  ],
  tgAloqaMatn: 'Kursga qo‘shilish (Admin bilan bog‘lanish)',
}

const HARF_INDEKSI = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 }

export function slugYasa(matn, fallback = 'element') {
  const asos = String(matn || '')
    .toLowerCase()
    .replace(/[’‘ʻʼ'`"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return asos || fallback
}

function tozaMatn(qiymat, maxLen = 4000) {
  if (typeof qiymat !== 'string') return ''
  return qiymat.trim().slice(0, maxLen)
}

function tozaUrl(qiymat) {
  return xavfsizPublicHavola(qiymat, { maxLen: 1000, ruxsatHttp: false })
}

/**
 * Turli formatdagi savollar JSON ini yagona qat'iy tuzilmaga keltiradi.
 * Qabul qiladi:
 *  - massiv yoki `{ savollar: [...] }`
 *  - variantlar: string[] yoki { id?, matn|text, rasmUrl? }[]
 *  - to'g'ri javob: `togriId` | `togri` ('a'..'f', 'A'..'F', indeks 0..5, yoki variant matni) | `togriIndeks`
 */
export function savollarniNormallashtir(kirish) {
  const xomMassiv = Array.isArray(kirish)
    ? kirish
    : Array.isArray(kirish?.savollar)
      ? kirish.savollar
      : null

  if (!xomMassiv || xomMassiv.length === 0) {
    return { ok: false, xato: 'Kamida 1 ta savol bo‘lishi kerak.' }
  }
  if (xomMassiv.length > 200) {
    return { ok: false, xato: 'Bitta testda eng ko‘pi 200 ta savol bo‘lishi mumkin.' }
  }

  const natija = []
  const ishlatilganSavolId = new Set()

  for (let i = 0; i < xomMassiv.length; i += 1) {
    const s = xomMassiv[i]
    if (!s || typeof s !== 'object') {
      return { ok: false, xato: `${i + 1}-savol formati noto‘g‘ri.` }
    }

    const matn = tozaMatn(s.matn ?? s.savol ?? s.question ?? '')
    const rasmUrl = tozaUrl(s.rasmUrl ?? s.rasm ?? s.image)
    if (!matn && !rasmUrl) {
      return { ok: false, xato: `${i + 1}-savol matni yoki rasmi bo‘sh.` }
    }

    const rawVar = !Array.isArray(s.variantlar) && s.variantlar && typeof s.variantlar === 'object'
      ? Object.entries(s.variantlar).map(([k, v]) => ({ id: k, matn: v }))
      : !Array.isArray(s.options) && s.options && typeof s.options === 'object'
        ? Object.entries(s.options).map(([k, v]) => ({ id: k, matn: v }))
        : Array.isArray(s.variantlar)
          ? s.variantlar
          : Array.isArray(s.options)
            ? s.options
            : null
    const xomVar = rawVar

    if (!xomVar || xomVar.length < 2 || xomVar.length > 6) {
      return { ok: false, xato: `${i + 1}-savolda kamida 2 ta, ko‘pi bilan 6 ta variant bo‘lishi kerak.` }
    }

    const variantlar = []
    const varIdSet = new Set()

    for (let j = 0; j < xomVar.length; j += 1) {
      const v = xomVar[j]
      const harf = String.fromCharCode(97 + j)
      let id = harf
      let vMatn = ''
      let vRasm = null

      if (typeof v === 'string') {
        vMatn = tozaMatn(v, 1000)
      } else if (v && typeof v === 'object') {
        id = tozaMatn(String(v.id || harf), 16).toLowerCase() || harf
        vMatn = tozaMatn(v.matn ?? v.text ?? v.label ?? '', 1000)
        vRasm = tozaUrl(v.rasmUrl ?? v.rasm ?? v.image)
      }

      if (!vMatn && !vRasm) {
        return { ok: false, xato: `${i + 1}-savolning ${j + 1}-varianti bo‘sh.` }
      }
      if (varIdSet.has(id)) {
        let sufik = j + 1
        while (varIdSet.has(`${harf}${sufik}`)) {
          sufik += 1
        }
        id = `${harf}${sufik}`
      }
      varIdSet.add(id)
      variantlar.push({ id, matn: vMatn, rasmUrl: vRasm })
    }

    let togriId = null
    const xomTogri = s.togriId ?? s.togri ?? s.togriJavob ?? s.correct ?? s.correctIndex ?? s.togriIndeks

    if (typeof xomTogri === 'number' && Number.isInteger(xomTogri)) {
      if (variantlar[xomTogri]) togriId = variantlar[xomTogri].id
    } else if (typeof xomTogri === 'string') {
      const k = xomTogri.trim()
      const kichik = k.toLowerCase()
      const byId = variantlar.find((v) => v.id === kichik)
      if (byId) {
        togriId = byId.id
      } else if (kichik in HARF_INDEKSI && variantlar[HARF_INDEKSI[kichik]]) {
        togriId = variantlar[HARF_INDEKSI[kichik]].id
      } else {
        // Variant matni (masalan togri: '1' va variantlar: ['1','2','3','4']) indeksdan ustun turadi
        const byText = variantlar.find((v) => v.matn.toLowerCase() === kichik)
        if (byText) {
          togriId = byText.id
        } else if (/^\d+$/.test(k) && Number(k) >= 0 && Number(k) < variantlar.length && variantlar[Number(k)]) {
          togriId = variantlar[Number(k)].id
        }
      }
    }

    if (!togriId) {
      return { ok: false, xato: `${i + 1}-savol uchun to‘g‘ri javob belgilanmagan.` }
    }

    const bazaId = tozaMatn(String(s.id ?? `q${i + 1}`), 32) || `q${i + 1}`
    let savolId = bazaId
    let sufik = 1
    while (ishlatilganSavolId.has(savolId)) {
      savolId = `${bazaId.slice(0, 24)}_${sufik}`
      sufik += 1
    }
    ishlatilganSavolId.add(savolId)

    const izoh = tozaMatn(s.izoh ?? s.explanation ?? '', 2000) || null

    natija.push({
      id: savolId,
      matn,
      rasmUrl,
      variantlar,
      togriId,
      izoh,
    })
  }

  return { ok: true, savollar: natija }
}

/**
 * Test hozir o‘quvchilar uchun ochiqmi:
 * ham admin qo‘lidan bergan `holat`, ham ixtiyoriy jadval (`boshlanishVaqti` / `tugashVaqti`)
 * birgalikda tekshiriladi.
 */
export function testHolatiniHisobla(test, hozir = new Date()) {
  if (!test) return { ochiq: false, holat: 'yopiq', sabab: 'Test topilmadi.' }
  const holat = test.holat || 'qoralama'
  if (holat === 'qoralama') {
    return { ochiq: false, holat: 'qoralama', sabab: 'Test hali nashr qilinmagan.' }
  }
  if (holat === 'yopiq') {
    return { ochiq: false, holat: 'yopiq', sabab: 'Admin ushbu testni yopgan.' }
  }

  const nowMs = hozir instanceof Date ? hozir.getTime() : new Date(hozir).getTime()
  const boshMs = test.boshlanishVaqti ? new Date(test.boshlanishVaqti).getTime() : null
  const tugMs = test.tugashVaqti ? new Date(test.tugashVaqti).getTime() : null

  if (boshMs && Number.isFinite(boshMs) && nowMs < boshMs) {
    return {
      ochiq: false,
      holat: 'kutilmoqda',
      sabab: 'Test belgilangan vaqtda ochiladi.',
      boshlanishVaqti: new Date(boshMs),
    }
  }
  if (tugMs && Number.isFinite(tugMs) && nowMs >= tugMs) {
    return {
      ochiq: false,
      holat: 'yakunlangan',
      sabab: 'Test topshirish muddati tugagan.',
      tugashVaqti: new Date(tugMs),
    }
  }

  return { ochiq: true, holat: 'faol', sabab: null }
}

function massivAralashtir(elementlar) {
  const nusxa = [...elementlar]
  for (let i = nusxa.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1)
    const tmp = nusxa[i]
    nusxa[i] = nusxa[j]
    nusxa[j] = tmp
  }
  return nusxa
}

/**
 * Urinish boshlanganda savollar va variantlarning tartibini tayyorlaydi.
 */
export function urinishTartibiniYarat(savollar, aralashtir = true) {
  const idlar = savollar.map((s) => s.id)
  const savolTartibi = aralashtir ? massivAralashtir(idlar) : idlar
  const variantTartibi = {}
  for (const s of savollar) {
    const varIds = s.variantlar.map((v) => v.id)
    variantTartibi[s.id] = aralashtir ? massivAralashtir(varIds) : varIds
  }
  return { savolTartibi, variantTartibi }
}

/**
 * Mijozga faqat savol va variantlar matnini qaytaradi (`togriId` va `izoh` olib tashlanadi).
 */
export function mijozUchunSavollar(savollar, savolTartibi, variantTartibi) {
  const xarita = new Map(savollar.map((s) => [s.id, s]))
  const tartib = Array.isArray(savolTartibi) && savolTartibi.length
    ? savolTartibi
    : savollar.map((s) => s.id)

  const natija = []
  for (let i = 0; i < tartib.length; i += 1) {
    const s = xarita.get(tartib[i])
    if (!s) continue
    const varMap = new Map(s.variantlar.map((v) => [v.id, v]))
    const varTartib = Array.isArray(variantTartibi?.[s.id])
      ? variantTartibi[s.id]
      : s.variantlar.map((v) => v.id)
    const variantlar = varTartib
      .map((vid) => varMap.get(vid))
      .filter(Boolean)
      .map((v) => ({ id: v.id, matn: v.matn, rasmUrl: v.rasmUrl || null }))

    natija.push({
      tartib: i + 1,
      id: s.id,
      matn: s.matn,
      rasmUrl: s.rasmUrl || null,
      variantlar,
    })
  }
  return natija
}

/**
 * Serverdagi vaqt limitini va qolgan soniyalarni hisoblaydi.
 */
export function qolganSoniyalar({ boshlanganVaqt, vaqtDaqiqa, hozir = new Date() }) {
  const boshMs = new Date(boshlanganVaqt).getTime()
  const nowMs = hozir instanceof Date ? hozir.getTime() : new Date(hozir).getTime()
  const jamiSoniya = Math.max(60, Math.min(240, Number(vaqtDaqiqa) || 20) * 60)
  const muddatMs = boshMs + jamiSoniya * 1000
  const qolganSoniya = Math.max(0, Math.ceil((muddatMs - nowMs) / 1000))
  const otganSoniya = Math.max(1, Math.min(jamiSoniya, Math.round((nowMs - boshMs) / 1000)))

  return {
    muddatMs,
    jamiSoniya,
    qolganSoniya,
    muddatTugadimi: nowMs >= muddatMs,
    sarflanganSoniya: otganSoniya,
  }
}

/**
 * O'quvchi javoblarini serverda tekshiradi va batafsil tahlil tuzadi.
 */
export function urinishniBahola({ savollar, savolTartibi, variantTartibi, javoblar = {}, izohKorsat = true }) {
  const xarita = new Map(savollar.map((s) => [s.id, s]))
  const tartib = Array.isArray(savolTartibi) && savolTartibi.length
    ? savolTartibi
    : savollar.map((s) => s.id)

  let ball = 0
  const tahlil = []

  for (let i = 0; i < tartib.length; i += 1) {
    const s = xarita.get(tartib[i])
    if (!s) continue
    const tanlanganId = typeof javoblar?.[s.id] === 'string' ? javoblar[s.id] : null
    const togri = tanlanganId !== null && tanlanganId === s.togriId
    if (togri) ball += 1

    const varMap = new Map(s.variantlar.map((v) => [v.id, v]))
    const varTartib = Array.isArray(variantTartibi?.[s.id])
      ? variantTartibi[s.id]
      : s.variantlar.map((v) => v.id)
    const variantlar = varTartib
      .map((vid) => varMap.get(vid))
      .filter(Boolean)
      .map((v) => ({ id: v.id, matn: v.matn, rasmUrl: v.rasmUrl || null }))

    tahlil.push({
      tartib: i + 1,
      id: s.id,
      matn: s.matn,
      rasmUrl: s.rasmUrl || null,
      variantlar,
      tanlanganId,
      togriId: s.togriId,
      togri,
      izoh: izohKorsat ? s.izoh || null : null,
    })
  }

  const jamiSavollar = tahlil.length
  const foiz = jamiSavollar > 0 ? Math.round((ball / jamiSavollar) * 1000) / 10 : 0

  return { ball, jamiSavollar, foiz, tahlil }
}

function urinishFoiziOl(u) {
  const hasFoiz =
    u?.foiz !== null && u?.foiz !== undefined && u?.foiz !== '' && Number.isFinite(Number(u.foiz))
  if (hasFoiz) return Number(u.foiz)
  const jamiSav = Number(u?.jamiSavollar)
  if (jamiSav > 0) return Math.round(((Number(u?.ball) || 0) / jamiSav) * 1000) / 10
  return null
}

/**
 * Birinchi urinishlarni deterministik tartiblaydi:
 * 1) Foiz (DESC) -> 2) Ball (DESC) -> 3) Sarflangan vaqt (ASC) -> 4) Yakunlangan vaqt (ASC) -> 5) ID (ASC)
 * (10/15/20 dinamik testlarda 10/10 = 100% natija 12/20 = 60% dan yuqori turishi, teng foizda esa
 * ko‘proq savol yechgan ball ustun bo‘lishi uchun.)
 */
export function reytingTartibla(urinishlar) {
  return [...(urinishlar || [])]
    .filter((u) => {
      if (!u || u.holat !== 'yakunlandi' || u.urinishRaqami !== 1 || !u.yakunlanganVaqt) return false
      if (u.user?.isBanned) return false
      if ((u.ball ?? 0) < 1) return false
      const foiz = urinishFoiziOl(u)
      if (foiz === null || foiz < 60) return false
      return true
    })
    .sort((a, b) => {
      const aFoiz = urinishFoiziOl(a) ?? 0
      const bFoiz = urinishFoiziOl(b) ?? 0
      if (bFoiz !== aFoiz) return bFoiz - aFoiz

      const ballFarq = (b.ball ?? 0) - (a.ball ?? 0)
      if (ballFarq !== 0) return ballFarq

      const aSek = Number.isFinite(a.sarflanganSoniya) ? a.sarflanganSoniya : Number.MAX_SAFE_INTEGER
      const bSek = Number.isFinite(b.sarflanganSoniya) ? b.sarflanganSoniya : Number.MAX_SAFE_INTEGER
      if (aSek !== bSek) return aSek - bSek

      const aVaqt = new Date(a.yakunlanganVaqt).getTime()
      const bVaqt = new Date(b.yakunlanganVaqt).getTime()
      if (aVaqt !== bVaqt) return aVaqt - bVaqt

      return String(a.id).localeCompare(String(b.id))
    })
}

/**
 * 24 soatlik "qayta sanalmaydigan" TOP-5 kesimini hisoblaydi:
 * O'quvchining 24 soatlik taymeri 1-urinishni yakunlagan (`yakunlanganVaqt`) lahzadan boshlanadi.
 * Aynan `yakunlanganVaqt + 24 soat` kesimida (o'sha lahzagacha yakunlangan barcha 1-urinishlar orasida)
 * u nechanchi o'rinda bo'lsa, o'sha o'ringa mos XP oladi (+100 / +80 / +60 / +40 / +20).
 */
export function top5KesimHisobla({ urinishlar, testId, hozir = new Date() }) {
  const nowMs = hozir instanceof Date ? hozir.getTime() : new Date(hozir).getTime()
  // Bir marta reyting bo'yicha tartiblaymiz (O(N log N)), so'ng yakunlanganVaqt bo'yicha
  // oldindan ko'rib chiqib, har bir kesimda qayta sort qilmasdan tartibli prefiks sanaymiz.
  const birinchiUrinishlar = reytingTartibla(urinishlar)
  const yakunMsMap = new Map()
  for (const u of birinchiUrinishlar) {
    yakunMsMap.set(u.id, new Date(u.yakunlanganVaqt).getTime())
  }

  const natijalar = []
  for (let i = 0; i < birinchiUrinishlar.length; i += 1) {
    const u = birinchiUrinishlar[i]
    if (u.mukofotTekshirildi) continue
    const yakunMs = yakunMsMap.get(u.id)
    const kesimMs = yakunMs + YIGIRMA_TORT_SOAT_MS
    if (nowMs < kesimMs) continue

    // birinchiUrinishlar allaqachon reyting bo'yicha tartiblangan:
    // u dan oldinda turgan va yakunlanganVaqt <= kesimMs bo'lgan urinishlar soni = u ning aniq 0-indeksi!
    let oldindagilar = 0
    for (let j = 0; j < i; j += 1) {
      if (yakunMsMap.get(birinchiUrinishlar[j].id) <= kesimMs) {
        oldindagilar += 1
      }
    }
    const orin = oldindagilar + 1
    const xp = oldindagilar < TOP5_MUKOFOTLAR.length ? TOP5_MUKOFOTLAR[oldindagilar] : 0

    natijalar.push({
      testId: testId || u.testId,
      userId: u.userId,
      urinishId: u.id,
      orin,
      xp,
      kesimVaqti: new Date(kesimMs),
    })
  }

  return natijalar
}

/**
 * Mobil reyting sahifasi uchun joriy TOP-5, foydalanuvchi o'rni va 24 soatlik taymerlarni tuzadi.
 */
export function jonliTop5Tuz({ urinishlar, mukofotlar = [], joriyUserId = null, hozir = new Date() }) {
  const nowMs = hozir instanceof Date ? hozir.getTime() : new Date(hozir).getTime()
  const tartibli = reytingTartibla(urinishlar)
  const mukofotByUser = new Map((mukofotlar || []).map((m) => [m.userId, m]))

  const top5 = tartibli.slice(0, 5).map((u, idx) => {
    const orin = idx + 1
    const yakunMs = new Date(u.yakunlanganVaqt).getTime()
    const kesimMs = yakunMs + YIGIRMA_TORT_SOAT_MS
    const qolganSoniya = Math.max(0, Math.ceil((kesimMs - nowMs) / 1000))
    const mukofot = mukofotByUser.get(u.userId) || null
    const tekshirildi = Boolean(u.mukofotTekshirildi)
    const mukofotHolati = mukofot ? 'berildi' : tekshirildi ? 'berilmadi' : 'kutilmoqda'
    return {
      orin,
      joriyJadvalOrni: orin,
      tarixiyOrin: mukofot ? mukofot.orin : null,
      urinishId: u.id,
      userId: u.userId,
      user: u.user || null,
      ball: u.ball,
      jamiSavollar: u.jamiSavollar,
      foiz: u.foiz,
      sarflanganSoniya: u.sarflanganSoniya,
      yakunlanganVaqt: u.yakunlanganVaqt,
      kesimVaqti: new Date(kesimMs),
      qolganSoniya,
      kutilayotganXp: tekshirildi || mukofot ? 0 : TOP5_MUKOFOTLAR[idx],
      mukofotHolati,
      mukofotTekshirildi: tekshirildi,
      olinganMukofot: mukofot ? { orin: mukofot.orin, xp: mukofot.xp, olinganVaqt: mukofot.olinganVaqt } : null,
    }
  })

  let joriyOrin = null
  if (joriyUserId) {
    const idx = tartibli.findIndex((u) => u.userId === joriyUserId)
    if (idx >= 0) {
      const u = tartibli[idx]
      const yakunMs = new Date(u.yakunlanganVaqt).getTime()
      const kesimMs = yakunMs + YIGIRMA_TORT_SOAT_MS
      const mukofot = mukofotByUser.get(u.userId) || null
      const tekshirildi = Boolean(u.mukofotTekshirildi)
      const mukofotHolati = mukofot ? 'berildi' : tekshirildi ? 'berilmadi' : 'kutilmoqda'
      joriyOrin = {
        orin: idx + 1,
        userId: u.userId,
        user: u.user || null,
        joriyJadvalOrni: idx + 1,
        tarixiyOrin: mukofot ? mukofot.orin : null,
        ball: u.ball,
        jamiSavollar: u.jamiSavollar,
        foiz: u.foiz,
        sarflanganSoniya: u.sarflanganSoniya,
        yakunlanganVaqt: u.yakunlanganVaqt,
        kesimVaqti: new Date(kesimMs),
        qolganSoniya: Math.max(0, Math.ceil((kesimMs - nowMs) / 1000)),
        kutilayotganXp: tekshirildi || mukofot || idx >= 5 ? 0 : TOP5_MUKOFOTLAR[idx],
        mukofotHolati,
        mukofotTekshirildi: tekshirildi,
        olinganMukofot: mukofot ? { orin: mukofot.orin, xp: mukofot.xp, olinganVaqt: mukofot.olinganVaqt } : null,
      }
    }
  }

  const oltinchi = tartibli[5]
  const oltinchiMukofot = oltinchi ? mukofotByUser.get(oltinchi.userId) || null : null

  return {
    top5,
    joriyOrin,
    oltinchiNomzod: oltinchi
      ? {
          userId: oltinchi.userId,
          user: oltinchi.user || null,
          mukofotTekshirildi: Boolean(oltinchi.mukofotTekshirildi),
          olinganMukofot: Boolean(oltinchiMukofot),
        }
      : null,
    jamiIshtirokchilar: tartibli.length,
    mukofotOlganlar: [...(mukofotlar || [])].sort(
      (a, b) => new Date(b.olinganVaqt).getTime() - new Date(a.olinganVaqt).getTime()
    ),
  }
}

/**
 * UTF-8 BOM bilan CSV matnini yasaydi (Excel formulalaridan himoya bilan).
 */
export function csvKatak(qiymat) {
  let s = qiymat === null || qiymat === undefined ? '' : String(qiymat)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function csvYasa(ustunlar, qatorlar) {
  const bosh = ustunlar.map(csvKatak).join(',')
  const tana = qatorlar.map((r) => ustunlar.map((_, i) => csvKatak(r[i])).join(','))
  return `\uFEFF${[bosh, ...tana].join('\r\n')}`
}

/**
 * Mavzu bo'yicha o'quvchining o'zlashtirish va qizil ogohlantirish holatini hisoblaydi:
 * - Kamida 1 marta >= 80% yechgan bo'lsa => `ozlashtirildi` (qizillik yechiladi)
 * - Hali >= 80% ga chiqmagan va 3+ marta < 80% yechgan bo'lsa => `qizil: true`
 * - Hali >= 80% ga chiqmagan va 1..2 marta < 80% yechgan bo'lsa => `qayta_yechish` (+10 XP rag'bati bilan)
 */
export function testOzlashtirishHolati(
  urinishlar,
  { ketmaKet = false, otishFoiz = OZLASHTIRISH_FOIZ, kerakliSoni = 3, vaqtDaqiqa = 20, hozir = new Date() } = {},
) {
  const nowMs = hozir instanceof Date ? hozir.getTime() : new Date(hozir).getTime()
  const tugaganlar = [...(urinishlar || [])]
    .filter((u) => {
      if (!u) return false
      if (u.holat === 'yakunlandi') return true
      if (u.holat === 'jarayonda' && u.boshlanganVaqt) {
        const limitMs = Math.max(60, Math.min(240, Number(u.vaqtDaqiqa || vaqtDaqiqa) || 20) * 60) * 1000
        return nowMs > new Date(u.boshlanganVaqt).getTime() + limitMs + 60_000
      }
      return false
    })
    .sort((a, b) => (a.urinishRaqami || 0) - (b.urinishRaqami || 0))

  const urinishSoni = tugaganlar.length
  const talab = ketmaKet ? Math.max(1, Number(kerakliSoni) || 3) : 1
  if (urinishSoni === 0) {
    return {
      holat: 'yechilmagan',
      ozlashtirildi: false,
      darsOtdi: false,
      kalitOchiq: false,
      qizil: false,
      qaytaBonusMumkin: false,
      urinishSoni: 0,
      engYaxshiFoiz: 0,
      oxirgiFoiz: null,
      ketmaKetPastSoni: 0,
      joriyKetmaKet: 0,
      maxKetmaKet: 0,
      kerakliSoni: talab,
    }
  }

  let engYaxshiFoiz = 0
  let seriya = 0
  let maxKetmaKet = 0
  let avval80Bor = false
  for (const u of tugaganlar) {
    const f = u.holat === 'yakunlandi' ? Number(u.foiz) || 0 : 0
    if (f > engYaxshiFoiz) engYaxshiFoiz = f
    if (u.holat === 'yakunlandi' && f >= OZLASHTIRISH_FOIZ) avval80Bor = true
    if (f >= otishFoiz) {
      seriya += 1
      if (seriya > maxKetmaKet) maxKetmaKet = seriya
    } else {
      seriya = 0
    }
  }

  const ozlashtirildi = maxKetmaKet >= talab
  const qaytaBonusMumkin = !avval80Bor
  const kalitOchiq = ketmaKet ? ozlashtirildi : true
  const oxirgiItem = tugaganlar[tugaganlar.length - 1]
  const oxirgiFoiz = oxirgiItem.holat === 'yakunlandi' ? Number(oxirgiItem.foiz) || 0 : 0
  let ketmaKetPastSoni = 0
  for (let i = tugaganlar.length - 1; i >= 0; i -= 1) {
    const fi = tugaganlar[i].holat === 'yakunlandi' ? Number(tugaganlar[i].foiz) || 0 : 0
    if (fi < otishFoiz) ketmaKetPastSoni += 1
    else break
  }

  if (ozlashtirildi) {
    return {
      holat: 'ozlashtirildi',
      ozlashtirildi: true,
      darsOtdi: true,
      kalitOchiq,
      qizil: false,
      qaytaBonusMumkin,
      urinishSoni,
      engYaxshiFoiz,
      oxirgiFoiz,
      ketmaKetPastSoni: 0,
      joriyKetmaKet: seriya,
      maxKetmaKet,
      kerakliSoni: talab,
    }
  }

  const qizil = urinishSoni >= QIZIL_URINISH_CHEGARA

  return {
    holat: qizil ? 'qizil_ogohlantirish' : 'qayta_yechish',
    ozlashtirildi: false,
    darsOtdi: false,
    kalitOchiq,
    qizil,
    qaytaBonusMumkin,
    urinishSoni,
    engYaxshiFoiz,
    oxirgiFoiz,
    ketmaKetPastSoni,
    joriyKetmaKet: seriya,
    maxKetmaKet,
    kerakliSoni: talab,
  }
}

/**
 * Kursdagi ochiq testlardan 1v1 Duel uchun tasodifiy savollar to'plamini tuzadi.
 */
export function duelSavollariniTanla(ochiqTestlar, soni = DUEL_SAVOL_SONI) {
  const havza = []
  for (const t of ochiqTestlar || []) {
    const list = Array.isArray(t?.savollar) ? t.savollar : []
    for (const s of list) {
      if (!s || !Array.isArray(s.variantlar) || s.variantlar.length < 2 || !s.togriId) continue
      havza.push({
        id: `dq_${havza.length + 1}`,
        sourceTestId: t.id,
        testId: t.id,
        testNomi: t.nomi || 'Test',
        mavzuNomi: t.mavzuNomi || '',
        matn: s.matn,
        rasmUrl: s.rasmUrl || null,
        variantlar: massivAralashtir(s.variantlar).map((v) => ({
          id: v.id,
          matn: v.matn,
          rasmUrl: v.rasmUrl || null,
        })),
        togriId: s.togriId,
        izoh: s.izoh || null,
      })
    }
  }

  if (havza.length === 0) return []
  return massivAralashtir(havza).slice(0, Math.max(1, soni))
}

/**
 * Duel yakunida ball va umumiy sarflangan vaqt bo'yicha g'olibni aniqlaydi.
 */
export function duelGolibniAniqlash({
  birinchiUserId,
  ikkinchiUserId,
  birinchiBall = 0,
  ikkinchiBall = 0,
  birinchiSoniya = 0,
  ikkinchiSoniya = 0,
}) {
  if (birinchiBall <= 0 && ikkinchiBall <= 0) {
    return { golibUserId: null, maglubUserId: null, sabab: 'durang_nol' }
  }
  if (birinchiBall > ikkinchiBall) {
    return { golibUserId: birinchiUserId, maglubUserId: ikkinchiUserId, sabab: 'ball' }
  }
  if (ikkinchiBall > birinchiBall) {
    return { golibUserId: ikkinchiUserId, maglubUserId: birinchiUserId, sabab: 'ball' }
  }
  if (birinchiSoniya + 0.05 < ikkinchiSoniya) {
    return { golibUserId: birinchiUserId, maglubUserId: ikkinchiUserId, sabab: 'vaqt' }
  }
  if (ikkinchiSoniya + 0.05 < birinchiSoniya) {
    return { golibUserId: ikkinchiUserId, maglubUserId: birinchiUserId, sabab: 'vaqt' }
  }
  return { golibUserId: null, maglubUserId: null, sabab: 'durang' }
}

/**
 * Duel g'olibiga +15 XP berish va sun'iy XP yig'ishdan himoya qoidasi:
 * 1) Kamida 1 ta to'g'ri javob bo'lsin
 * 2) Kuniga eng ko'pi bilan 3 ta g'alabadan XP olinsin
 * 3) Bir xil raqib ustidan bir kunda faqat 1 marta XP olinsin
 */
export function duelXpBerilsinmi({ golibUserId, maglubUserId, golibBall = 0, bugungiXpDuellar = [] }) {
  if (!golibUserId || golibBall < 1) {
    return { xp: 0, sabab: 'ball_yetarli_emas' }
  }
  if (bugungiXpDuellar.length >= DUEL_KUNLIK_XP_LIMIT) {
    return { xp: 0, sabab: 'kunlik_limit' }
  }
  const shuRaqibdanOlganmi = bugungiXpDuellar.some((d) => {
    const raqib = d.birinchiUserId === golibUserId ? d.ikkinchiUserId : d.birinchiUserId
    return maglubUserId && raqib === maglubUserId
  })
  if (shuRaqibdanOlganmi) {
    return { xp: 0, sabab: 'bir_xil_raqib' }
  }
  return { xp: DUEL_GOLIB_XP, sabab: 'berildi' }
}

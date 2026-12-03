import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  DUEL_GOLIB_XP,
  DUEL_KUNLIK_XP_LIMIT,
  ILOVA_BOSHLANGICH_XP,
  OZLASHTIRISH_BONUS_XP,
  TOP5_MUKOFOTLAR,
  YIGIRMA_TORT_SOAT_MS,
  csvYasa,
  duelGolibniAniqlash,
  duelSavollariniTanla,
  duelXpBerilsinmi,
  jonliTop5Tuz,
  mijozUchunSavollar,
  qolganSoniyalar,
  reytingTartibla,
  savollarniNormallashtir,
  slugYasa,
  testHolatiniHisobla,
  testOzlashtirishHolati,
  top5KesimHisobla,
  urinishTartibiniYarat,
  urinishniBahola,
} from '../lib/ilova-kurs.js'
import {
  driveFileIdAjrat,
  drivePreviewUrl,
  r2ImzolanganHavola,
  r2KalitYasa,
  testDarsRaqaminiAjrat,
  testUchunMajburiyVideolar,
  videoProgressHisobla,
} from '../lib/ilova-video.js'
import {
  azolikFaolmi,
  kursDaraxtiniTuz,
  YETTI_KATEGORIYA,
} from '../lib/ilova-daraxt.js'
import {
  darsZanjiriniHisobla,
  ketmaKetOtdiHisobla,
  savolBankidanTanla,
} from '../lib/ilova-zanjir.js'
import {
  MASALA_RANG,
  kalitdanSonVaBirlik,
  kalitSolishtir,
  bittaMasalaniBahola,
  matritsaJamla,
  transkriptniMasalalargaBogla,
  masalaRasmTekshiruvXulosasi,
  usulVaqtKodlariniNormallashtir,
  koChirishPromptiniTuz,
} from '../lib/ilova-masala-v1.js'
import { kimyoMatnniLatexga } from '../lib/kimyo-matn-format.js'

describe('JDA Kimyo Ilova (/ilova/kurs) — yadro testlar', () => {
  test('savollarniNormallashtir turli formatlarni yagona shaklga keltiradi va xatoni tutadi', () => {
    const res = savollarniNormallashtir({
      savollar: [
        {
          savol: 'Suvning formulasi nima?',
          variantlar: ['H2O', 'CO2', 'NaCl', 'CH4'],
          togri: 'A',
          izoh: 'Suv vodorod va kisloroddan tashkil topgan',
        },
        {
          matn: 'Kislorodning molyar massasi?',
          variantlar: [
            { id: 'x1', matn: '16 g/mol' },
            { id: 'x2', matn: '32 g/mol' },
          ],
          togriIndeks: 1,
        },
      ],
    })
    assert.equal(res.ok, true)
    assert.equal(res.savollar.length, 2)
    assert.equal(res.savollar[0].togriId, 'a')
    assert.equal(res.savollar[1].togriId, 'x2')

    const xato = savollarniNormallashtir([{ savol: 'Test', variantlar: ['Bir'], togri: 0 }])
    assert.equal(xato.ok, false)
  })

  test('testHolatiniHisobla ham qolda holatni, ham jadvalni tekshiradi', () => {
    const hozir = new Date('2026-12-01T10:00:00Z')
    assert.equal(testHolatiniHisobla({ holat: 'qoralama' }, hozir).ochiq, false)
    assert.equal(testHolatiniHisobla({ holat: 'yopiq' }, hozir).ochiq, false)
    assert.equal(testHolatiniHisobla({ holat: 'faol' }, hozir).ochiq, true)

    assert.equal(
      testHolatiniHisobla(
        { holat: 'faol', boshlanishVaqti: new Date('2026-12-01T11:00:00Z') },
        hozir,
      ).holat,
      'kutilmoqda',
    )
    assert.equal(
      testHolatiniHisobla(
        { holat: 'faol', tugashVaqti: new Date('2026-12-01T09:59:00Z') },
        hozir,
      ).holat,
      'yakunlangan',
    )
    assert.equal(
      testHolatiniHisobla(
        {
          holat: 'faol',
          boshlanishVaqti: new Date('2026-12-01T08:00:00Z'),
          tugashVaqti: new Date('2026-12-01T12:00:00Z'),
        },
        hozir,
      ).ochiq,
      true,
    )
  })

  test('mijozUchunSavollar togri javob va izohni yashiradi, urinishniBahola serverda hisoblaydi', () => {
    const { savollar } = savollarniNormallashtir([
      { id: 's1', matn: 'Na ning tartib raqami?', variantlar: ['11', '12', '13', '14'], togri: 0, izoh: '11-element' },
      { id: 's2', matn: 'Cl ning valentligi?', variantlar: ['I', 'VIII'], togri: 'a', izoh: 'Asosiy -I / I' },
    ])
    const { savolTartibi, variantTartibi } = urinishTartibiniYarat(savollar, true)
    const mijozga = mijozUchunSavollar(savollar, savolTartibi, variantTartibi)
    assert.equal(mijozga.length, 2)
    for (const q of mijozga) {
      assert.equal('togriId' in q, false)
      assert.equal('izoh' in q, false)
    }

    const baho = urinishniBahola({
      savollar,
      savolTartibi,
      variantTartibi,
      javoblar: { s1: 'a', s2: 'b' },
      izohKorsat: true,
    })
    assert.equal(baho.ball, 1)
    assert.equal(baho.jamiSavollar, 2)
    assert.equal(baho.foiz, 50)
    assert.equal(baho.tahlil.find((t) => t.id === 's1').togri, true)
    assert.equal(baho.tahlil.find((t) => t.id === 's1').izoh, '11-element')
  })

  test('24 soatlik TOP-5 qoidasi: qayta sanalmaydi, bir testdan bir necha +100 XP va faqat 1-urinish kiradi', () => {
    const t0 = new Date('2026-12-01T10:00:00Z').getTime()
    const urinishlar = [
      // A: 10:00 da 9/10 ball bilan tugatadi -> 10:00 da #1 edi, 14:00 da B undan o'zadi (#2 ga tushadi)
      {
        id: 'uA1',
        testId: 't1',
        userId: 'A',
        urinishRaqami: 1,
        holat: 'yakunlandi',
        ball: 9,
        sarflanganSoniya: 300,
        yakunlanganVaqt: new Date(t0),
        mukofotTekshirildi: false,
      },
      // A ning 2-urinishi: 10/10 olsa ham reytingga KIRMASLIGI kerak!
      {
        id: 'uA2',
        testId: 't1',
        userId: 'A',
        urinishRaqami: 2,
        holat: 'yakunlandi',
        ball: 10,
        sarflanganSoniya: 50,
        yakunlanganVaqt: new Date(t0 + 1000 * 60 * 30),
        mukofotTekshirildi: false,
      },
      // B: 14:00 da 10/10 ball bilan #1 ga chiqadi
      {
        id: 'uB1',
        testId: 't1',
        userId: 'B',
        urinishRaqami: 1,
        holat: 'yakunlandi',
        ball: 10,
        sarflanganSoniya: 250,
        yakunlanganVaqt: new Date(t0 + 4 * 3600 * 1000),
        mukofotTekshirildi: false,
      },
      // C: ertasi kuni 11:00 da (A ning 24 soatidan KEYIN, B ning 24 soatidan OLDIN!) 10/10 va tezroq (200s) bilan #1 ga chiqadi
      {
        id: 'uC1',
        testId: 't1',
        userId: 'C',
        urinishRaqami: 1,
        holat: 'yakunlandi',
        ball: 10,
        sarflanganSoniya: 200,
        yakunlanganVaqt: new Date(t0 + 25 * 3600 * 1000),
        mukofotTekshirildi: false,
      },
    ]

    // 1) A tugatganidan 23 soat o'tganda hali hech kimga mukofot berilmaydi
    const haliErta = top5KesimHisobla({
      urinishlar,
      testId: 't1',
      hozir: new Date(t0 + 23 * 3600 * 1000),
    })
    assert.equal(haliErta.length, 0)

    // 2) Ertasi kuni 10:30 da faqat A ning 24 soati to'lgan -> A o'sha 10:00 kesimida #2 (+80 XP)
    const aVaqtida = top5KesimHisobla({
      urinishlar,
      testId: 't1',
      hozir: new Date(t0 + 24.5 * 3600 * 1000),
    })
    assert.equal(aVaqtida.length, 1)
    assert.equal(aVaqtida[0].userId, 'A')
    assert.equal(aVaqtida[0].orin, 2)
    assert.equal(aVaqtida[0].xp, 80)

    // 3) 48 soatdan keyin tekshirilganda A (#2 -> +80), B (#2 -> +80, chunki C B ning 24h idan oldin kelgan), C (#1 -> +100)
    const hammasi = top5KesimHisobla({
      urinishlar,
      testId: 't1',
      hozir: new Date(t0 + 60 * 3600 * 1000),
    })
    const byUser = new Map(hammasi.map((x) => [x.userId, x]))
    assert.equal(byUser.get('A').orin, 2)
    assert.equal(byUser.get('A').xp, 80)
    assert.equal(byUser.get('B').orin, 2)
    assert.equal(byUser.get('B').xp, 80)
    assert.equal(byUser.get('C').orin, 1)
    assert.equal(byUser.get('C').xp, 100)

    // A ning 2-urinishi (uA2) umuman reyting va mukofotga kirmaganini tekshiramiz
    assert.equal(byUser.size, 3)
    assert.equal(reytingTartibla(urinishlar).length, 3)
  })

  test('bir testdan ikki oquvchi alohida vaqtda +100 XP ola oladi va 6-orin +0 XP oladi', () => {
    const t0 = new Date('2026-12-01T08:00:00Z').getTime()
    // Birinchi bo'lib U1 9/10 bilan 1-o'rinda 24 soat turadi -> +100 XP
    // Keyin 30 soatdan keyin U2..U7 keladi va U2 10/10 bilan 24 soat #1 turadi -> U2 ham +100 XP!
    const urinishlar = [
      { id: 'u1', testId: 't2', userId: 'U1', urinishRaqami: 1, holat: 'yakunlandi', ball: 9, sarflanganSoniya: 300, yakunlanganVaqt: new Date(t0), mukofotTekshirildi: false },
      { id: 'u2', testId: 't2', userId: 'U2', urinishRaqami: 1, holat: 'yakunlandi', ball: 10, sarflanganSoniya: 100, yakunlanganVaqt: new Date(t0 + 30 * 3600 * 1000), mukofotTekshirildi: false },
      { id: 'u3', testId: 't2', userId: 'U3', urinishRaqami: 1, holat: 'yakunlandi', ball: 10, sarflanganSoniya: 150, yakunlanganVaqt: new Date(t0 + 31 * 3600 * 1000), mukofotTekshirildi: false },
      { id: 'u4', testId: 't2', userId: 'U4', urinishRaqami: 1, holat: 'yakunlandi', ball: 10, sarflanganSoniya: 200, yakunlanganVaqt: new Date(t0 + 32 * 3600 * 1000), mukofotTekshirildi: false },
      { id: 'u5', testId: 't2', userId: 'U5', urinishRaqami: 1, holat: 'yakunlandi', ball: 10, sarflanganSoniya: 250, yakunlanganVaqt: new Date(t0 + 33 * 3600 * 1000), mukofotTekshirildi: false },
      { id: 'u6', testId: 't2', userId: 'U6', urinishRaqami: 1, holat: 'yakunlandi', ball: 10, sarflanganSoniya: 280, yakunlanganVaqt: new Date(t0 + 34 * 3600 * 1000), mukofotTekshirildi: false },
      { id: 'u7', testId: 't2', userId: 'U7', urinishRaqami: 1, holat: 'yakunlandi', ball: 8, sarflanganSoniya: 400, yakunlanganVaqt: new Date(t0 + 35 * 3600 * 1000), mukofotTekshirildi: false },
    ]
    const res = top5KesimHisobla({ urinishlar, testId: 't2', hozir: new Date(t0 + 100 * 3600 * 1000) })
    const m = new Map(res.map((r) => [r.userId, r]))
    assert.equal(m.get('U1').xp, 100)
    assert.equal(m.get('U2').xp, 100)
    assert.equal(m.get('U3').xp, 80)
    assert.equal(m.get('U4').xp, 60)
    assert.equal(m.get('U5').xp, 40)
    assert.equal(m.get('U6').xp, 20)
    assert.equal(m.get('U7').xp, 0)
    assert.equal(m.get('U7').orin, 7)

    const jonli = jonliTop5Tuz({ urinishlar, joriyUserId: 'U1', hozir: new Date(t0 + 36 * 3600 * 1000) })
    assert.equal(jonli.top5.length, 5)
    assert.equal(jonli.top5[0].userId, 'U2')
    assert.equal(jonli.joriyOrin.orin, 6)
    assert.equal(jonli.jamiIshtirokchilar, 7)
  })

  test('yordamchi konstantalar va csvYasa formula inyeksiyasidan himoyalaydi', () => {
    assert.equal(ILOVA_BOSHLANGICH_XP, 20)
    assert.deepEqual(TOP5_MUKOFOTLAR, [100, 80, 60, 40, 20])
    assert.equal(YIGIRMA_TORT_SOAT_MS, 86400000)
    assert.equal(slugYasa('Atom Tuzilishi 1-Dars'), 'atom-tuzilishi-1-dars')

    const { qolganSoniya, muddatTugadimi } = qolganSoniyalar({
      boshlanganVaqt: new Date('2026-12-01T10:00:00Z'),
      vaqtDaqiqa: 10,
      hozir: new Date('2026-12-01T10:09:00Z'),
    })
    assert.equal(qolganSoniya, 60)
    assert.equal(muddatTugadimi, false)

    const csv = csvYasa(['Ism', 'Ball'], [['=CMD()', 10]])
    assert.ok(csv.startsWith('\uFEFF'))
    assert.ok(csv.includes("'=CMD()"))
  })

  test('testOzlashtirishHolati: qayta yechish (+10 XP), 3 marta <80% qizarish va >=80% da qizildan chiqish', () => {
    assert.equal(OZLASHTIRISH_BONUS_XP, 10)

    const bosh = testOzlashtirishHolati([])
    assert.equal(bosh.holat, 'yechilmagan')
    assert.equal(bosh.qizil, false)
    assert.equal(bosh.qaytaBonusMumkin, false)

    // 1 va 2 marta <80% => qizil emas, lekin qayta yechishga undaydi
    const ikkiPast = testOzlashtirishHolati([
      { urinishRaqami: 1, holat: 'yakunlandi', foiz: 50 },
      { urinishRaqami: 2, holat: 'yakunlandi', foiz: 75 },
    ])
    assert.equal(ikkiPast.holat, 'qayta_yechish')
    assert.equal(ikkiPast.qizil, false)
    assert.equal(ikkiPast.qaytaBonusMumkin, true)
    assert.equal(ikkiPast.engYaxshiFoiz, 75)

    // Ketma-ket 3 marta <80% => QIZIL OGOHLANTIRISH!
    const uchPast = testOzlashtirishHolati([
      { urinishRaqami: 1, holat: 'yakunlandi', foiz: 40 },
      { urinishRaqami: 2, holat: 'yakunlandi', foiz: 60 },
      { urinishRaqami: 3, holat: 'yakunlandi', foiz: 79 },
    ])
    assert.equal(uchPast.holat, 'qizil_ogohlantirish')
    assert.equal(uchPast.qizil, true)
    assert.equal(uchPast.urinishSoni, 3)
    assert.equal(uchPast.qaytaBonusMumkin, true)

    // 4-urinishda >=80% yechildi => qizillik yechiladi va "ozlashtirildi" bo'ladi
    const tuzatildi = testOzlashtirishHolati([
      { urinishRaqami: 1, holat: 'yakunlandi', foiz: 40 },
      { urinishRaqami: 2, holat: 'yakunlandi', foiz: 60 },
      { urinishRaqami: 3, holat: 'yakunlandi', foiz: 79 },
      { urinishRaqami: 4, holat: 'yakunlandi', foiz: 85 },
    ])
    assert.equal(tuzatildi.holat, 'ozlashtirildi')
    assert.equal(tuzatildi.ozlashtirildi, true)
    assert.equal(tuzatildi.qizil, false)
    assert.equal(tuzatildi.qaytaBonusMumkin, false)
    assert.equal(tuzatildi.engYaxshiFoiz, 85)
  })

  test('1v1 Duel mantiqi: savol tanlash, golib va tezlik tay-breyk, kunlik/raqib anti-farm himoyasi', () => {
    assert.equal(DUEL_GOLIB_XP, 15)
    assert.equal(DUEL_KUNLIK_XP_LIMIT, 3)

    const savollar = Array.from({ length: 6 }, (_, i) => ({
      id: `q${i + 1}`,
      matn: `Savol ${i + 1}`,
      variantlar: [
        { id: 'a', matn: 'A' },
        { id: 'b', matn: 'B' },
      ],
      togriId: 'a',
    }))
    const tanlangan = duelSavollariniTanla([{ id: 't1', nomi: 'Atom', mavzuNomi: '1-mavzu', savollar }], 5)
    assert.equal(tanlangan.length, 5)

    // Ball bo'yicha g'olib
    assert.equal(
      duelGolibniAniqlash({
        birinchiUserId: 'u1',
        ikkinchiUserId: 'u2',
        birinchiBall: 4,
        ikkinchiBall: 3,
        birinchiSoniya: 80,
        ikkinchiSoniya: 40,
      }).golibUserId,
      'u1',
    )

    // Teng ballda tezroq ishlagan g'olib
    assert.equal(
      duelGolibniAniqlash({
        birinchiUserId: 'u1',
        ikkinchiUserId: 'u2',
        birinchiBall: 4,
        ikkinchiBall: 4,
        birinchiSoniya: 52.4,
        ikkinchiSoniya: 38.1,
      }).golibUserId,
      'u2',
    )

    // 0:0 da hech kim g'olib emas (0 XP)
    assert.equal(
      duelGolibniAniqlash({
        birinchiUserId: 'u1',
        ikkinchiUserId: 'u2',
        birinchiBall: 0,
        ikkinchiBall: 0,
      }).golibUserId,
      null,
    )

    // XP anti-farm tekshiruvlari
    assert.equal(
      duelXpBerilsinmi({ golibUserId: 'u1', maglubUserId: 'u2', golibBall: 3, bugungiXpDuellar: [] }).xp,
      15,
    )
    assert.equal(
      duelXpBerilsinmi({
        golibUserId: 'u1',
        maglubUserId: 'u2',
        golibBall: 3,
        bugungiXpDuellar: [{ birinchiUserId: 'u1', ikkinchiUserId: 'u2' }],
      }).sabab,
      'bir_xil_raqib',
    )
    assert.equal(
      duelXpBerilsinmi({
        golibUserId: 'u1',
        maglubUserId: 'u9',
        golibBall: 5,
        bugungiXpDuellar: [
          { birinchiUserId: 'u1', ikkinchiUserId: 'u2' },
          { birinchiUserId: 'u1', ikkinchiUserId: 'u3' },
          { birinchiUserId: 'u4', ikkinchiUserId: 'u1' },
        ],
      }).sabab,
      'kunlik_limit',
    )
  })

  test('xavfsizlik va poyga (race-condition) audit himoyalari joyida', () => {
    const ildiz = process.cwd()
    const ipCheklov = readFileSync(join(ildiz, 'lib/ip-cheklov.js'), 'utf8')
    assert.ok(ipCheklov.includes('ilova_email:'), 'ilova_email cheklov qoidasi bolishi shart')
    assert.ok(ipCheklov.includes('ilova_tg:'), 'ilova_tg cheklov qoidasi bolishi shart')

    const mashqApi = readFileSync(join(ildiz, 'app/api/ilova/kurs/mashq/route.js'), 'utf8')
    assert.ok(
      mashqApi.includes('yakunlanganTestIds.has(tId)'),
      'yechilmagan testning togri javoblari mashq API da oshkor bolmasligi shart',
    )

    const duelApi = readFileSync(join(ildiz, 'app/api/ilova/kurs/duel/route.js'), 'utf8')
    assert.ok(
      duelApi.includes('FOR UPDATE'),
      'duel javoblari parallel bosilganda FOR UPDATE qulfi bilan himoyalangan bolishi shart',
    )

    const faylApi = readFileSync(join(ildiz, 'app/api/admin/ilova-kurs/fayl/route.js'), 'utf8')
    assert.ok(faylApi.includes('rasmSehrliBaytTuri') && faylApi.includes('pdfSehrliBaytmi'))

    const webhook = readFileSync(join(ildiz, 'app/api/telegram/webhook/route.js'), 'utf8')
    assert.ok(webhook.includes('!/^\\/start(?:@\\w+)?(?:\\s|$)/i.test(matn)'))

    const layout = readFileSync(join(ildiz, 'app/ilova/kurs/layout.js'), 'utf8')
    assert.ok(layout.includes('-webkit-user-select: none') && layout.includes('@media print'))

    const suvBelgisi = readFileSync(join(ildiz, 'app/ilova/kurs/IlovaSuvBelgisi.jsx'), 'utf8')
    assert.ok(suvBelgisi.includes('PrintScreen') && suvBelgisi.includes('visibilitychange'))

    const keshKodi = readFileSync(join(ildiz, 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')
    assert.ok(keshKodi.includes('tozaUser') && keshKodi.includes('ilovaFetch'))

    // Qoralama (admin tasdiqlamagan) testlar foydalanuvchiga korinmasligi va admin panel boshqaruvi
    assert.equal(testHolatiniHisobla({ holat: 'qoralama' }).ochiq, false)
    assert.ok(mashqApi.includes("holat: { not: 'qoralama' }"))
    const holatApi = readFileSync(join(ildiz, 'app/api/ilova/kurs/holat/route.js'), 'utf8')
    assert.ok(holatApi.includes("holat: { not: 'qoralama' }"))
    const adminApi = readFileSync(join(ildiz, 'app/api/admin/ilova-kurs/route.js'), 'utf8')
    assert.ok(adminApi.includes('testlar_ommaviy_holat'))
    const adminUi = readFileSync(join(ildiz, 'app/admin/ilova-kurs/IlovaKursBoshqaruvi.jsx'), 'utf8')
    assert.ok(adminUi.includes('Ko‘rsatish (Tasdiqlash)') && adminUi.includes('testlar_ommaviy_holat'))

    // Video poydevori: Cloudflare R2 SigV4 + Google Drive himoyalari
    const videoApi = readFileSync(join(ildiz, 'app/api/ilova/kurs/video/route.js'), 'utf8')
    assert.ok(videoApi.includes("holat: { not: 'qoralama' }") && videoApi.includes('r2ImzolanganHavola'))
    const pleyerUi = readFileSync(join(ildiz, 'app/ilova/kurs/IlovaVideoPleyer.jsx'), 'utf8')
    assert.ok(pleyerUi.includes('nodownload') && pleyerUi.includes('disablePictureInPicture'))
  })

  test('Video poydevori: R2 SigV4 imzolangan URL va Google Drive ID ajratish ishlaydi', () => {
    const kalit = r2KalitYasa({
      kursSlug: 'Kimyo 0 dan',
      darsRaqam: 18,
      turRaqami: 3,
      faylNomi: 'Elektron Formula!.mp4',
    })
    assert.ok(kalit.startsWith('ilova-kurs/videolar/kimyo-0-dan/d18_u3_') && kalit.endsWith('.mp4'))

    const fakeKonfig = {
      tayyor: true,
      accountId: 'acc12345',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      bucket: 'jda-kurs-videolar',
      host: 'acc12345.r2.cloudflarestorage.com',
      region: 'auto',
    }
    const url = r2ImzolanganHavola({
      method: 'GET',
      kalit,
      muddatSoniya: 1200,
      konfig: fakeKonfig,
      now: new Date('2026-11-30T12:00:00Z'),
    })
    assert.ok(url.startsWith('https://acc12345.r2.cloudflarestorage.com/jda-kurs-videolar/'))
    assert.ok(url.includes('X-Amz-Algorithm=AWS4-HMAC-SHA256'))
    assert.ok(url.includes('X-Amz-Expires=1200'))
    assert.ok(/X-Amz-Signature=[0-9a-f]{64}$/.test(url))

    const dId = driveFileIdAjrat('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing')
    assert.equal(dId, '1AbCdEfGhIjKlMnOpQrStUvWxYz')
    assert.equal(drivePreviewUrl(dId), 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/preview')
    assert.equal(driveFileIdAjrat('qisqa'), null)

    // Majburiy video progress anti-cheat tekshiruvlari
    const soxta = videoProgressHisobla({
      avvalgi: null,
      yangiJoriySoniya: 120,
      jamiSoniya: 120,
      deltaWallSoniya: 1,
      tugadiBosildi: true,
    })
    assert.equal(soxta.tugallandi, false, '1 soniyada 120s ga sakrash tugallandi bolmasligi shart')
    assert.ok(soxta.maxSoniya <= 6)

    // Haqiqiy bosqichma-bosqich ko'rish (2x gacha tezlikda yetarli devor vaqti bilan)
    let holat = null
    for (let s = 15; s <= 120; s += 15) {
      holat = videoProgressHisobla({
        avvalgi: holat,
        yangiJoriySoniya: s,
        jamiSoniya: 120,
        deltaWallSoniya: 10,
        tugadiBosildi: s === 120,
      })
    }
    assert.equal(holat.tugallandi, true)
    assert.equal(holat.foiz, 100)

    // Tugallangandan keyin orqaga qaytarsa ham tugallandi o'chmasligi kerak
    const orqaga = videoProgressHisobla({
      avvalgi: holat,
      yangiJoriySoniya: 15,
      jamiSoniya: 120,
      deltaWallSoniya: 5,
    })
    assert.equal(orqaga.tugallandi, true)

    const testApi = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/test/route.js'), 'utf8')
    assert.ok(testApi.includes('testUchunMajburiyVideolar') && testApi.includes('kursVideoKorish'))
    const vp = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaVideoPleyer.jsx'), 'utf8')
    assert.ok(vp.includes('seekBlokla') && vp.includes('visibilitychange') && vp.includes('gdrive'))

    // Nazariy video bo'yicha avtomatik test qulfi tekshiruvi
    assert.equal(testDarsRaqaminiAjrat({ nomi: '17-dars testi', slug: 'kimyo-17', tartib: 1 }), 17)
    assert.equal(testDarsRaqaminiAjrat({ nomi: 'Orbitallar', slug: 'kimyo-0-dan-18-dars', tartib: 2 }), 18)
    assert.equal(testDarsRaqaminiAjrat({ nomi: 'Nazorat', slug: 'yakuniy', tartib: 5 }), 5)

    const mockTest17 = { id: 't17', kursId: 'k1', nomi: '17-dars testi', slug: 'k-17-dars', tartib: 17, majburiyVideoId: null }
    const mockVideolar = [
      { id: 'v_qoralama', kursId: 'k1', darsRaqam: 17, bolim: 'dars', holat: 'qoralama', manbaTuri: 'gdrive', driveFileId: 'abc12345678901234' },
      { id: 'v_usul', kursId: 'k1', darsRaqam: 17, bolim: 'usul', holat: 'faol', manbaTuri: 'gdrive', driveFileId: 'abc12345678901235' },
      { id: 'v_naz_drive', kursId: 'k1', darsRaqam: 17, bolim: 'dars', holat: 'faol', manbaTuri: 'gdrive', driveFileId: 'abc12345678901236' },
      { id: 'v_naz_18', kursId: 'k1', darsRaqam: 18, bolim: 'dars', holat: 'faol', manbaTuri: 'r2', r2Kalit: 'a/b.mp4' },
    ]
    const maj17 = testUchunMajburiyVideolar(mockTest17, mockVideolar)
    assert.deepEqual(maj17.map((v) => v.id), ['v_naz_drive'])

    const mockTestWithExplicit = { ...mockTest17, majburiyVideoId: 'v_usul' }
    const majExplicit = testUchunMajburiyVideolar(mockTestWithExplicit, mockVideolar)
    assert.deepEqual(majExplicit.map((v) => v.id), ['v_usul', 'v_naz_drive'])

    // Bosqich 1 tekshiruvlari: manifest, xira suv belgisi, landscape va Tungi Mushuk
    const manifest = JSON.parse(readFileSync(join(process.cwd(), 'public/ilova/kurs/manifest.webmanifest'), 'utf8'))
    assert.equal(manifest.orientation, 'any')
    assert.ok(manifest.icons.some((i) => i.purpose === 'maskable' && i.src.includes('maskable')))
    const sb = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaSuvBelgisi.jsx'), 'utf8')
    assert.ok(sb.includes('opacity-[0.022]') && sb.includes('PROCTORED EXAM'))
    assert.ok(vp.includes('rotate(90deg)') && vp.includes('orientation?.lock'))
    const maskot = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaMaskot.jsx'), 'utf8')
    assert.ok(maskot.includes('Tungi Mushuk') && !/\bAI\b/.test(maskot))
  })

  test('Bosqich 2: 7 kategoriya daraxti, muddati otgan obuna, 3 kunlik sinov chegarasi, 3x80% zanjir va savol banki', () => {
    assert.equal(YETTI_KATEGORIYA.length, 7)

    const now = new Date('2026-12-01T12:00:00Z')
    assert.equal(azolikFaolmi({ holat: 'faol', tugashAt: '2026-12-04T12:00:00Z' }, now), true)
    assert.equal(azolikFaolmi({ holat: 'faol', tugashAt: '2026-11-30T12:00:00Z' }, now), false)

    const daraxt = kursDaraxtiniTuz({
      kurslar: [
        { id: 'k0', slug: 'kimyo-0-dan', nomi: 'Kimyo 0 dan', turkumTuri: 'nazariy', ketmaKet: true, tartib: 1 },
        { id: 'k1', slug: 'kimyo-0-dan-1-chorak', nomi: '1-chorak', otaId: 'k0', turkumTuri: 'nazariy', ketmaKet: true, narxSom: 150000, tartib: 1 },
        { id: 'k2', slug: 'kimyo-0-dan-2-chorak', nomi: '2-chorak', otaId: 'k0', turkumTuri: 'nazariy', ketmaKet: true, narxSom: 150000, tartib: 2 },
      ],
      azoliklar: [
        { kursId: 'k1', holat: 'faol', manba: 'trial', tugashAt: '2026-12-04T12:00:00Z', sinovDarsChegarasi: 3 },
      ],
      adminmi: false,
      hozir: now,
    })

    assert.equal(daraxt.ildizlar[0].qismanOchiq, true)
    assert.equal(daraxt.ildizlar[0].qismanSinov, true)
    assert.equal(daraxt.ochiqIds.includes('k1'), true)
    assert.equal(daraxt.ochiqIds.includes('k2'), false)

    // 3x ketma-ket >=80% seriyasi
    const seriya = ketmaKetOtdiHisobla([
      { holat: 'yakunlandi', foiz: 90, yakunlanganVaqt: '2026-12-01T01:00:00Z' },
      { holat: 'yakunlandi', foiz: 80, yakunlanganVaqt: '2026-12-01T02:00:00Z' },
      { holat: 'yakunlandi', foiz: 65, yakunlanganVaqt: '2026-12-01T03:00:00Z' }, // uzildi
      { holat: 'yakunlandi', foiz: 85, yakunlanganVaqt: '2026-12-01T04:00:00Z' },
      { holat: 'yakunlandi', foiz: 80, yakunlanganVaqt: '2026-12-01T05:00:00Z' },
      { holat: 'yakunlandi', foiz: 95, yakunlanganVaqt: '2026-12-01T06:00:00Z' },
    ], 80)
    assert.equal(seriya.joriyKetmaKet, 3)
    assert.equal(seriya.maxKetmaKet, 3)

    // Savollar bankidan tasodifiy tanlash
    const bankDan = savolBankidanTanla({
      savollar: Array.from({ length: 12 }, (_, i) => ({
        id: `sb_${i + 1}`,
        matn: `S${i + 1}`,
        variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }],
        togriId: 'a',
      })),
      soni: 5,
      aralashtir: true,
    })
    assert.equal(bankDan.length, 5)

    // Avtomatik zanjir: 1-dars tugamaguncha 2-dars qulflanadi, 4-dars sinovda yopiq
    const zanjir = darsZanjiriniHisobla({
      kurs: { id: 'k1', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
      videolar: [
        { id: 'v1', kursId: 'k1', darsRaqam: 1, bolim: 'dars', nomi: '1-dars video', majburiyKorish: true },
        { id: 'v2', kursId: 'k1', darsRaqam: 2, bolim: 'dars', nomi: '2-dars video', majburiyKorish: true },
        { id: 'v4', kursId: 'k1', darsRaqam: 4, bolim: 'dars', nomi: '4-dars video', majburiyKorish: true },
      ],
      qollanmalar: [
        { id: 'q1', kursId: 'k1', darsRaqam: 1, nomi: '1-dars PDF', betlarSoni: 4, minOqishSoniya: 120, majburiy: true },
      ],
      testlar: [
        { id: 't1', kursId: 'k1', nomi: '1-dars quiz', slug: 'd1', savollarSoni: 10, savolBankDanSoni: 0 },
      ],
      videoKorishMap: { v1: { tugallandi: true, foiz: 100 } },
      qollanmaOqishMap: { q1: { tugallandi: true, oxirgiBet: 4, korilganBetlar: [1, 2, 3, 4], yigilganSoniya: 130 } },
      testUrinishMap: {
        t1: [
          { holat: 'yakunlandi', foiz: 85, yakunlanganVaqt: '2026-12-01T01:00:00Z' },
          { holat: 'yakunlandi', foiz: 90, yakunlanganVaqt: '2026-12-01T02:00:00Z' },
        ],
      },
      sinovDarsChegarasi: 3,
      adminmi: false,
    })

    assert.equal(zanjir[0].ochiq, true)
    assert.equal(zanjir[0].bosqich1.tugadi, true)
    assert.equal(zanjir[0].bosqich2.tugadi, false) // 2/3, hali 3/3 emas
    assert.equal(zanjir[0].testlar[0].kalitYopiq, true)
    assert.equal(zanjir[1].ochiq, false) // 2-dars qulflangan
    assert.equal(zanjir[1].qulfSababi, 'oldingi_dars_tugallanmagan')
    assert.equal(zanjir[2].qulfSababi, 'sinov_chegara') // 4-dars sinov chegarasidan tashqarida

    // Sinov chegarasi barcha kontent endpointlarida (video, qollanma, test) qat'iy tekshiriladi
    const vidApi = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/video/route.js'), 'utf8')
    const qolApi = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/qollanma/route.js'), 'utf8')
    const testApi = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/test/route.js'), 'utf8')
    assert.ok(vidApi.includes('sinovDarsChegarasi') && qolApi.includes('sinovDarsChegarasi'))
    assert.ok(qolApi.includes('kirish') && testApi.includes('birlashganSavollar'))
  })

  test('Bosqich 3: v1 masala deterministik baholash, 5 rang matritsasi va dars zanjiri bilan uyg‘unligi', () => {
    // 1. Kalitdan son/birlik ajratish va birlik konversiyasi
    assert.deepEqual(kalitdanSonVaBirlik('22,4 L'), { son: 22.4, birlik: 'l', xom: '22.4 L' })
    assert.equal(kalitSolishtir('3,01·10^22', { togriKalit: '3.01*10^22' }).mos, true)
    assert.equal(kalitSolishtir('1,4 mol atom', { togriKalit: '1.4 mol' }).mos, true)
    assert.equal(kalitSolishtir('11 g CO2', { togriKalit: '11 g' }).mos, true)
    assert.equal(kalitSolishtir('36,12·10^23 ta atom', { togriKalit: '3.612*10^24' }).mos, true)
    assert.equal(kalitSolishtir('500 ml', { togriKalit: '0.5 L', asosiySon: 0.5, birlik: 'l' }).mos, true)
    assert.equal(kalitSolishtir('1.2 kg', { togriKalit: '1200 g', asosiySon: 1200, birlik: 'g' }).mos, true)
    assert.equal(kalitSolishtir('22.2 L', { togriKalit: '22.4 L', asosiySon: 22.4, birlik: 'l', ruxsatXatoFoiz: 2 }).mos, true)
    assert.equal(kalitSolishtir('10 g', { togriKalit: '10 L', asosiySon: 10, birlik: 'l' }).mos, false)

    // 1b. Har bir masala uchun muqobil kalitlar (Fe3O4 / 232 / 63,54) ham qabul qilinadi
    assert.equal(kalitSolishtir('Fe3O4', { togriKalit: 'A', muqobilKalitlar: ['Fe3O4', '232'] }).mos, true)
    assert.equal(kalitSolishtir('232', { togriKalit: 'A', muqobilKalitlar: ['Fe3O4', '232'] }).mos, true)
    assert.equal(kalitSolishtir('63,54', { togriKalit: 'D', muqobilKalitlar: ['63.54'] }).mos, true)
    assert.equal(kalitSolishtir('Fe2O3', { togriKalit: 'A', muqobilKalitlar: ['Fe3O4', '232'] }).mos, false)
    const muqobilYashil = bittaMasalaniBahola(
      { yozilganRaqam: 56, mosRaqam: 56, yechimBor: true, yechimQadamlari: '72.41/56=1.29; 27.59/16=1.72; Fe3O4', harfJavob: null, hisobKalit: 'Fe3O4', yakuniyKalit: 'Fe3O4', mantiqTogri: true },
      { raqam: 56, togriKalit: 'A', muqobilKalitlar: ['Fe3O4', '3:4'], usulRaqami: 2 },
    )
    assert.equal(muqobilYashil.rang, MASALA_RANG.YASHIL)

    // 2. 5 rangli baholash va raqam almashishi (#23 yozib #24 ni yechgan)
    const s24 = { raqam: 24, togriKalit: '44.8 L', asosiySon: 44.8, birlik: 'l', usulRaqami: 3 }
    const yashil = bittaMasalaniBahola(
      { yozilganRaqam: 23, mosRaqam: 24, yechimBor: true, yechimQadamlari: 'n = 2 mol; V = 2 * 22.4 = 44.8 L', yakuniyKalit: '44.8 L', mantiqTogri: true },
      s24,
    )
    assert.equal(yashil.rang, MASALA_RANG.YASHIL)
    assert.equal(yashil.raqamAlmashgan, true)
    assert.equal(yashil.raqam, 24)

    const binafsha = bittaMasalaniBahola(
      { yozilganRaqam: 24, mosRaqam: 24, yechimBor: false, yechimQadamlari: '', yakuniyKalit: '44.8 L', mantiqTogri: false },
      s24,
    )
    assert.equal(binafsha.rang, MASALA_RANG.BINAFSHA)

    const kulrang = bittaMasalaniBahola(
      { yozilganRaqam: 24, mosRaqam: 24, yechimBor: true, yechimQadamlari: 'n = 2 mol; V = 2 * 22.4 = 42.8 L', yakuniyKalit: '42.8 L', mantiqTogri: true, maydaXato: 'Oxirgi ko‘paytirishda xato' },
      s24,
    )
    assert.equal(kulrang.rang, MASALA_RANG.KULRANG)

    const sariq = bittaMasalaniBahola(
      { yozilganRaqam: 24, mosRaqam: 24, yechimBor: true, yechimQadamlari: 'V = m / M formula xato', yakuniyKalit: '11.2 L', mantiqTogri: false },
      s24,
    )
    assert.equal(sariq.rang, MASALA_RANG.SARIQ)
    assert.equal(bittaMasalaniBahola(null, s24).rang, MASALA_RANG.QIZIL)

    // 3. 30 talik matritsa chegarasi (min 26 yashil, max 4 binafsha, 0 kulrang/sariq/qizil)
    const otganMat = [
      ...Array.from({ length: 26 }, () => ({ rang: MASALA_RANG.YASHIL })),
      ...Array.from({ length: 4 }, () => ({ rang: MASALA_RANG.BINAFSHA })),
    ]
    assert.equal(matritsaJamla(otganMat, { yashilMin: 26, binafshaMax: 4 }).otdi, true)

    const yiqilganMat = [
      ...Array.from({ length: 25 }, () => ({ rang: MASALA_RANG.YASHIL })),
      ...Array.from({ length: 5 }, () => ({ rang: MASALA_RANG.BINAFSHA })),
    ]
    assert.equal(matritsaJamla(yiqilganMat, { yashilMin: 26, binafshaMax: 4 }).otdi, false)

    // 4. Qayta yuklashda avval yashil bo'lgan masalalar saqlanib qoladi (incremental)
    const savollar3 = [
      { raqam: 1, togriKalit: '10 g', asosiySon: 10, birlik: 'g' },
      { raqam: 2, togriKalit: '20 g', asosiySon: 20, birlik: 'g' },
      { raqam: 3, togriKalit: '30 g', asosiySon: 30, birlik: 'g' },
    ]
    const birlashgan = transkriptniMasalalargaBogla({
      savollar: savollar3,
      oldingiNatijalar: [{ raqam: 1, rang: MASALA_RANG.YASHIL, oqilganKalit: '10 g', oqilganYechim: 'm = 10 g' }],
      transkriptlar: [{ yozilganRaqam: 2, mosRaqam: 2, yechimBor: true, yechimQadamlari: 'm = 0.5 * 40 = 20 g', yakuniyKalit: '20 g', mantiqTogri: true }],
    })
    assert.equal(birlashgan[0].rang, MASALA_RANG.YASHIL)
    assert.equal(birlashgan[1].rang, MASALA_RANG.YASHIL)
    assert.equal(birlashgan[2].rang, MASALA_RANG.QIZIL)

    // 5. Majburiy masala to'plami 2-dars zanjirini qulflaydi
    const masalaZanjir = darsZanjiriniHisobla({
      kurs: { id: 'km1', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
      videolar: [
        { id: 'v1', kursId: 'km1', darsRaqam: 1, bolim: 'dars', nomi: '1-dars', majburiyKorish: true },
        { id: 'v2', kursId: 'km1', darsRaqam: 2, bolim: 'dars', nomi: '2-dars', majburiyKorish: true },
      ],
      masalaToplamlar: [
        { id: 'mt1', kursId: 'km1', darsRaqam: 1, nomi: '1-dars masalalar', masalaSoni: 30, yashilMin: 26, majburiy: true },
      ],
      videoKorishMap: { v1: { tugallandi: true, foiz: 100 } },
      masalaTopshiriqMap: { mt1: { yashilSoni: 20, otdi: false } },
      adminmi: false,
    })
    assert.equal(masalaZanjir[0].bosqich2.tugadi, false)
    assert.equal(masalaZanjir[1].ochiq, false)

    // 6. O'quvchi UI da 'AI' yoki 'v5' iboralari yo'qligi hamda daftar yechimi yechimKorildi bilan yopilishi
    const masalaUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaMasalaBolimi.jsx'), 'utf8')
    const masalaApi = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/masala/route.js'), 'utf8')
    const webhookApi = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/tolov/webhook/route.js'), 'utf8')
    assert.equal(/\bAI\b|Sun.?iy|\bv5\b/i.test(masalaUi), false)
    assert.ok(masalaApi.includes('yechimKorildi') && masalaApi.includes('yechim_och'))
    assert.ok(masalaApi.includes('sinovDarsChegarasi') && masalaApi.split('yechim_och')[1].includes('masalaRuxsatTekshir'))
    assert.ok(webhookApi.includes('noyobSumma * 100') && webhookApi.includes('tolov.noyobSumma'))
    assert.ok(masalaUi.includes('BoyitilganMatn') && masalaUi.includes('kimyoMatnniLatexga'))
    assert.ok(masalaUi.includes('so‘nggi chora') && masalaUi.includes('usul namuna videosi'))
    const masalaEngine = readFileSync(join(process.cwd(), 'lib/ilova-masala-v1.js'), 'utf8')
    assert.ok(masalaEngine.includes('muqobilKalitlar') && !masalaEngine.includes('gemini-4-flash'))

    // 7. Matematik va kimyoviy iboralarni KaTeX/mhchem formatiga chiroyli o'girish
    const fmt = kimyoMatnniLatexga('V = m / M emas, V = n × 22.4 L ishlatiladi')
    assert.ok(fmt.includes('\\frac{m}{M}') && fmt.includes('\\times') && fmt.includes('$'))
    const kim = kimyoMatnniLatexga('H2SO4 + 2NaOH -> Na2SO4 + 2H2O')
    assert.ok(kim.includes('\\ce{H2SO4 + 2NaOH -> Na2SO4 + 2H2O}'))
    assert.equal(kimyoMatnniLatexga('3/3 urinish · 10 g/mol'), '3/3 urinish · 10 g/mol')
    const allaqachon = '$V = \\frac{m}{M}$'
    assert.equal(kimyoMatnniLatexga(allaqachon), allaqachon)

    // 8. Audio kitoblar moduli xavfsizlik va o'quvchi UI tekshiruvi
    const audioApi = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/audio/route.js'), 'utf8')
    const adminAudioApi = readFileSync(join(process.cwd(), 'app/api/admin/ilova-kurs/audio/route.js'), 'utf8')
    const adminMasalaApi = readFileSync(join(process.cwd(), 'app/api/admin/ilova-kurs/masala/route.js'), 'utf8')
    const audioUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaAudioBolimi.jsx'), 'utf8')
    assert.ok(audioApi.includes('sinovDarsChegarasi') && audioApi.includes('Accept-Ranges') && audioApi.includes('isBanned'))
    assert.ok(adminAudioApi.includes('audioSehrliBaytMosmi') && adminMasalaApi.includes('pdf_yangila'))
    assert.equal(/\bAI\b|Sun.?iy|\bv5\b/i.test(audioUi), false)
    // 9. Sekin internet, qayta yuklangan rasm va noto'g'ri/boshqa mavzu rasm himoyasi
    const saqlanadiganYashil = transkriptniMasalalargaBogla({
      savollar: savollar3,
      oldingiNatijalar: [{ raqam: 1, rang: MASALA_RANG.YASHIL, oqilganKalit: '10 g', oqilganYechim: 'm = 10 g' }],
      transkriptlar: [{ yozilganRaqam: 1, mosRaqam: 1, yechimBor: false, yakuniyKalit: '99 g', mantiqTogri: false }],
    })
    assert.equal(saqlanadiganYashil[0].rang, MASALA_RANG.YASHIL)
    assert.equal(saqlanadiganYashil[0].oqilganKalit, '10 g')

    const selfiRad = masalaRasmTekshiruvXulosasi({
      parsed: { masalalar: [], radEtilganBetlar: [{ bet: 1, sifat: 'daftar_emas', sabab: 'Rasmda daftar emas' }] },
      savollar: savollar3,
      betlarSoni: 1,
    })
    assert.equal(selfiRad.ok, false)
    assert.equal(selfiRad.xatoTuri, 'notogri_rasm')

    const tarmoqRad = masalaRasmTekshiruvXulosasi({
      parsed: { masalalar: [], xatoBetlar: [1], qabulQilinganBetIndekslari: [] },
      savollar: savollar3,
      betlarSoni: 1,
    })
    assert.equal(tarmoqRad.ok, false)
    assert.equal(tarmoqRad.xatoTuri, 'tarmoq')

    const boshqaToplam = masalaRasmTekshiruvXulosasi({
      parsed: { masalalar: [{ yozilganRaqam: 56, mosRaqam: 56, yakuniyKalit: 'Fe3O4' }] },
      savollar: savollar3,
      betlarSoni: 1,
    })
    assert.equal(boshqaToplam.ok, false)
    assert.equal(boshqaToplam.xatoTuri, 'boshqa_toplam')

    const qismanOgoh = masalaRasmTekshiruvXulosasi({
      parsed: {
        masalalar: [{ yozilganRaqam: 1, mosRaqam: 1, yakuniyKalit: '10 g' }],
        radEtilganBetlar: [{ bet: 2, sifat: 'xira', sabab: 'Rasm xira' }],
        xatoBetlar: [],
        qabulQilinganBetIndekslari: [0],
      },
      savollar: savollar3,
      betlarSoni: 2,
    })
    assert.equal(qismanOgoh.ok, true)
    assert.deepEqual(qismanOgoh.qabulQilinganBetIndekslari, [0])
    assert.equal(qismanOgoh.ogohlantirishlar.length, 1)

    assert.ok(masalaApi.includes('yuklanganHashlar') && masalaApi.includes('savollarHash') && masalaApi.includes('MIN_RASM_BYTES'))
    assert.ok(masalaApi.includes('isBanned') && masalaApi.includes('tezlikOshdimi') && masalaApi.includes('TEKSHIRUV_COOLDOWN_MS'))
    assert.ok(masalaUi.includes('rasmSiqVaTekshir') && masalaUi.includes('navigator.onLine') && masalaUi.includes('toplamRef'))
    assert.ok(masalaUi.includes('xaritaOchiq') && masalaUi.includes('qolganXatolar') && masalaUi.includes('Qolgan xatolar tahlili') && masalaUi.includes('oqilganYechim'))

    // 9e. Jumanji ekspeditsiya yo'lagi (bulutlar + 3D stansiyalar + Tungi Mushuk holatlari + Organika choraklari)
    const yolakUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaDarsYolagi.jsx'), 'utf8')
    const maskotUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaMaskot.jsx'), 'utf8')
    const daraxtLib = readFileSync(join(process.cwd(), 'lib/ilova-daraxt.js'), 'utf8')
    assert.ok(yolakUi.includes('BulutQatlami') && yolakUi.includes('BulutliChorakBloki') && yolakUi.includes('jda-tugma-3d') && yolakUi.includes('jda-qulf-tebran'))
    assert.ok(maskotUi.includes("holat === 'sayohat'") && maskotUi.includes("holat === 'boss'") && maskotUi.includes("holat === 'qulf'") && maskotUi.includes('jda-pufak-1'))
    assert.ok(daraxtLib.includes('organik-kimyo-1-chorak') && daraxtLib.includes('organik-kimyo-2-chorak'))
    assert.ok(masalaApi.includes("body.amal === 'qayta_yechish'") && masalaUi.includes('qaytaYechishniBoshla'))
    const azoliDaraxt = kursDaraxtiniTuz({
      kurslar: [
        { id: 'k1', slug: 'kimyo-0-dan-1-chorak', nomi: '1-chorak', turkumTuri: 'nazariy', tartib: 1 },
        { id: 'kq', slug: 'quiz-testlar', nomi: 'Quiz testlar', turkumTuri: 'quiz', tartib: 3 },
        { id: 'km', slug: 'masala-darslari', nomi: 'Masala darslari', turkumTuri: 'masala', tartib: 4 },
      ],
      azoliklar: [{ kursId: 'k1', holat: 'faol', manba: 'admin', tugashAt: null }],
      adminmi: false,
    })
    assert.equal(azoliDaraxt.tekisRoyxat.find((k) => k.id === 'kq')?.ochiq, true)
    assert.equal(azoliDaraxt.tekisRoyxat.find((k) => k.id === 'km')?.ochiq, true)
    const azosizDaraxt = kursDaraxtiniTuz({
      kurslar: [
        { id: 'kq', slug: 'quiz-testlar', nomi: 'Quiz testlar', turkumTuri: 'quiz', tartib: 3 },
        { id: 'km', slug: 'masala-darslari', nomi: 'Masala darslari', turkumTuri: 'masala', tartib: 4 },
      ],
      azoliklar: [],
      adminmi: false,
    })
    assert.equal(azosizDaraxt.tekisRoyxat.find((k) => k.id === 'kq')?.ochiq, false)
    assert.equal(azosizDaraxt.tekisRoyxat.find((k) => k.id === 'km')?.ochiq, false)

    // 9f. Qayta yechishda (avvalOtdi: true, otdi: false) joriy masala natijasi yangilanadi, lekin keyingi darslar qulflanib qolmaydi
    const qaytaZanjir = darsZanjiriniHisobla({
      kurs: { id: 'k1', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
      masalaToplamlar: [
        { id: 'mt5', kursId: 'k1', darsRaqam: 5, alohidaDars: true, nomi: '5+ Masala', masalaSoni: 30, yashilMin: 26, majburiy: true },
      ],
      videolar: [
        { id: 'v6', kursId: 'k1', darsRaqam: 6, bolim: 'dars', nomi: '6-dars', majburiyKorish: true },
      ],
      masalaTopshiriqMap: {
        mt5: { yashilSoni: 0, otdi: false, providerMeta: { avvalOtdi: true } },
      },
      adminmi: false,
    })
    const m5Node = qaytaZanjir.find((d) => d.masalaDarsmi)
    const d6Node = qaytaZanjir.find((d) => d.darsRaqam === 6)
    assert.equal(m5Node?.tugallandi, false)
    assert.equal(d6Node?.ochiq, true)
    assert.ok(masalaEngine.includes("sifat !== 'yaroqli' ? sifat : 'bosh_bet'"))

    // 9b. Formula, elektron konfiguratsiya, tengsizlik va ko'p sonli javoblarni qat'iy baholash
    assert.equal(kalitSolishtir('Fe3Cl9', { togriKalit: 'Fe3O4' }).mos, false)
    assert.equal(kalitSolishtir('3', { togriKalit: 'Fe3O4' }).mos, false)
    assert.equal(kalitSolishtir('Ca_{3}N_{2}', { togriKalit: 'Ca3N2' }).mos, true)
    assert.equal(kalitSolishtir('1s1', { togriKalit: '1s2 2s2 2p6 3s2' }).mos, false)
    assert.equal(kalitSolishtir('1s^2 2s^2 2p^6 3s^2', { togriKalit: '1s2 2s2 2p6 3s2' }).mos, true)
    assert.equal(kalitSolishtir('[Ne] 3s^2 3p^4', { togriKalit: '[Ne] 3s2 3p4' }).mos, true)
    assert.equal(kalitSolishtir('Mg^{2+} < Mg', { togriKalit: 'Mg2+ < Mg' }).mos, true)
    assert.equal(kalitSolishtir('16 ta orbital, 18 ta elektron', { togriKalit: '16 orbital, 32 elektron' }).mos, false)
    assert.equal(kalitSolishtir('16 ta orbital, 32 ta elektron', { togriKalit: '16 orbital, 32 elektron' }).mos, true)
    assert.equal(kalitSolishtir('7,2 g Mg, 21,3 g Cl2, 28,5 g', { togriKalit: '7.2 g Mg, 21.3 g Cl2 va 28.5 g MgCl2' }).mos, true)
    assert.equal(kalitSolishtir('7,2 g Mg, 21,3 g Cl2, 99,9 g MgCl2', { togriKalit: '7.2 g Mg, 21.3 g Cl2 va 28.5 g MgCl2' }).mos, false)
    const tengsizlikYashil = bittaMasalaniBahola(
      { yozilganRaqam: 1, mosRaqam: 1, yakuniyKalit: 'Mg2+ < Mg', yechimBor: true, yechimQadamlari: 'Kation qavati kichik: Mg2+ < Mg', mantiqTogri: true },
      { raqam: 1, togriKalit: 'Mg2+ < Mg' },
    )
    assert.equal(tengsizlikYashil.rang, MASALA_RANG.YASHIL)
    assert.equal(kalitdanSonVaBirlik('Fe3O4').son, null)
    assert.equal(kalitdanSonVaBirlik('1s2 2s2').son, null)
    assert.equal(kalitdanSonVaBirlik('16 orbital, 32 elektron').son, null)

    // 9c. 1..10 usullar uchun vaqt kodi (startSec / endSec) normallashtirish va pleyerga ulanishi
    const vaqtlar = usulVaqtKodlariniNormallashtir([
      { usulRaqami: 3, nom: 'Kation radiusi', startSec: 210, endSec: 395 },
      { usulRaqami: 1, nom: 'Asosiy tushuncha', startSec: 45, endSec: 205 },
      { usulRaqami: 2, nom: 'Noto‘g‘ri endSec', startSec: 500, endSec: 120 },
      { usulRaqami: 99, nom: 'Chetdan tashqari', startSec: 10 },
    ])
    assert.equal(vaqtlar.length, 3)
    assert.equal(vaqtlar[0].usulRaqami, 1)
    assert.equal(vaqtlar[0].startSec, 45)
    assert.equal(vaqtlar[0].endSec, 205)
    assert.equal(vaqtlar[1].endSec, null)
    const pleyerSrc = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaVideoPleyer.jsx'), 'utf8')
    assert.ok(pleyerSrc.includes('boshlanishSoniya') && pleyerSrc.includes('tugashSoniya'))
    assert.ok(adminMasalaApi.includes('usullar_saqla') && masalaApi.includes('usulVaqtKodlari'))

    // 9d. Vision SI ni JDA Kimyo metodikasi (uslubYoriqnomasi) ga o'qitish va kalitni sir saqlash
    const promptMetod = koChirishPromptiniTuz(
      [{ raqam: 1, usulRaqami: 1, togriKalit: 'MAXFIY_KALIT_999', shartMatn: 'Ca3N2 elektron ko‘chishi', birlik: 'mol' }],
      { uslubYoriqnomasi: '1 mol H2O da 2 mol vodorod bog‘i hisoblansin', usulVaqtKodlari: [{ usulRaqami: 1, nom: 'Zaryad balansi', startSec: 10 }] },
    )
    assert.ok(promptMetod.includes('JDA KIMYO STANDART METODIKASI'))
    assert.ok(promptMetod.includes('1 mol H2O da 2 mol vodorod bog‘i'))
    assert.ok(promptMetod.includes('[usul #1: Zaryad balansi]'))
    assert.equal(promptMetod.includes('MAXFIY_KALIT_999'), false)

    // 10. 18+ MASALA alohida dars zanjiri (17 -> 18 -> 18+ MASALA -> 19)
    const ch2MasalaZanjir = darsZanjiriniHisobla({
      kurs: { id: 'ch2', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
      videolar: [
        { id: 'v18', kursId: 'ch2', darsRaqam: 18, bolim: 'dars', nomi: '18-dars nazariya', majburiyKorish: true },
        { id: 'v18u', kursId: 'ch2', darsRaqam: 18, bolim: 'usul', turRaqami: 1, nomi: '18+ masala usullari', majburiyKorish: false },
        { id: 'v19', kursId: 'ch2', darsRaqam: 19, bolim: 'dars', nomi: '19-dars nazariya', majburiyKorish: true },
      ],
      masalaToplamlar: [
        { id: 'mt18', kursId: 'ch2', darsRaqam: 18, alohidaDars: true, nomi: 'Masala yechish: 17–18-mavzular', masalaSoni: 30, yashilMin: 26, majburiy: true },
      ],
      videoKorishMap: { v18: { tugallandi: true, foiz: 100 } },
      masalaTopshiriqMap: { mt18: { yashilSoni: 10, otdi: false } },
      adminmi: false,
    })
    assert.equal(ch2MasalaZanjir.length, 3)
    assert.equal(ch2MasalaZanjir[0].darsRaqam, 18)
    assert.equal(ch2MasalaZanjir[0].masalaDarsmi, false)
    assert.equal(ch2MasalaZanjir[0].videolar.length, 1) // faqat 18-dars nazariya
    assert.equal(ch2MasalaZanjir[1].masalaDarsmi, true)
    assert.equal(ch2MasalaZanjir[1].raqamBelgi, '18+')
    assert.equal(ch2MasalaZanjir[1].videolar[0].id, 'v18u') // usul videosi 18+ ga tushadi
    assert.equal(ch2MasalaZanjir[1].ochiq, true)
    assert.equal(ch2MasalaZanjir[2].darsRaqam, 19)
    assert.equal(ch2MasalaZanjir[2].ochiq, false) // 18+ tugamaguncha 19-dars yopiq!

    const ch2Otdi = darsZanjiriniHisobla({
      kurs: { id: 'ch2', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
      videolar: [
        { id: 'v18', kursId: 'ch2', darsRaqam: 18, bolim: 'dars', nomi: '18-dars nazariya', majburiyKorish: true },
        { id: 'v19', kursId: 'ch2', darsRaqam: 19, bolim: 'dars', nomi: '19-dars nazariya', majburiyKorish: true },
      ],
      masalaToplamlar: [
        { id: 'mt18', kursId: 'ch2', darsRaqam: 18, alohidaDars: true, nomi: 'Masala yechish: 17–18-mavzular', masalaSoni: 30, yashilMin: 26, majburiy: true },
      ],
      videoKorishMap: { v18: { tugallandi: true, foiz: 100 } },
      masalaTopshiriqMap: { mt18: { yashilSoni: 26, otdi: true } },
      adminmi: false,
    })
    assert.equal(ch2Otdi[2].ochiq, true) // 18+ o'tgach 19-dars ochildi!

    // 11. /ilova/kurs ichidagi barcha <Ikon nom="..." /> lar components/Ikon.jsx da mavjudligi
    const ikonManba = readFileSync(join(process.cwd(), 'components/Ikon.jsx'), 'utf8')
    const mavjudIkonlar = new Set([...ikonManba.matchAll(/^  ([a-zA-Z0-9_]+):/gm)].map((m) => m[1]))
    const ilovaKursFayllar = readdirSync(join(process.cwd(), 'app/ilova/kurs')).filter((f) => f.endsWith('.jsx'))
    for (const fayl of ilovaKursFayllar) {
      const matn = readFileSync(join(process.cwd(), 'app/ilova/kurs', fayl), 'utf8')
      for (const m of matn.matchAll(/<Ikon\b[^>]*\bnom=["']([a-zA-Z0-9_]+)["']/g)) {
        assert.ok(mavjudIkonlar.has(m[1]), `${fayl} da noma'lum Ikon: ${m[1]}`)
      }
      assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(matn), false, `${fayl} da ortiqcha Unicode emoji qolgan`)
      assert.equal(/\bfetch\(/.test(matn), false, `${fayl} da oddiy fetch() o‘rniga ilovaFetch() ishlatilishi kerak`)
    }

    // 12. 18+ MASALA, video, duel, audio va PDF zanjir qulfini API orqali aylanib o'tishga qarshi server himoyasi
    const testRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/test/route.js'), 'utf8')
    const qollanmaRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/qollanma/route.js'), 'utf8')
    const videoRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/video/route.js'), 'utf8')
    const duelRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/duel/route.js'), 'utf8')
    const audioRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/audio/route.js'), 'utf8')
    const tolovRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/tolov/route.js'), 'utf8')
    const profilRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/profil/route.js'), 'utf8')
    const elonRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/elon/tasdiq/route.js'), 'utf8')
    const qollanmaUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaQollanmaPleyer.jsx'), 'utf8')
    const reytingLib = readFileSync(join(process.cwd(), 'lib/ilova-kurs-reyting.js'), 'utf8')
    assert.ok(reytingLib.includes('kursZanjiriniYukle') && reytingLib.includes('kursMasalaToplam'))
    assert.ok(testRoute.includes('kursZanjiriniYukle') && testRoute.includes('isBanned'))
    assert.ok(masalaApi.includes('kursZanjiriniYukle') && masalaApi.includes('masalaRuxsatTekshir'))
    assert.ok(videoRoute.includes('videoRuxsatTekshir') && videoRoute.includes('kursZanjiriniYukle'))
    assert.ok(duelRoute.includes('isBanned') && duelRoute.includes('sinovDarsChegarasi') && duelRoute.includes('sinovDuelXonasiRuxsatlimi'))
    assert.ok(audioRoute.includes('isBanned') && audioRoute.includes('AbortController') && audioRoute.includes('kurs: { select: { faol: true } }'))
    assert.ok(tolovRoute.includes('isBanned') && tolovRoute.includes('chekBlobgaYuklash'))
    assert.ok(profilRoute.includes('isBanned') && elonRoute.includes('isBanned'))
    assert.ok(qollanmaRoute.includes('isBanned') && qollanmaRoute.includes('sinovDarsChegarasi') && qollanmaRoute.includes('AbortController'))
    assert.ok(qollanmaUi.includes('renderTaskRef') && qollanmaUi.includes('RenderingCancelledException'))

    // 13. Kichik sonli kimyoviy javoblar (< 1), dm^3/sm^3 va LaTeX daraja aniqligi + mashq/reyting/admin himoyasi
    assert.equal(kalitSolishtir('0.005 mol', { togriKalit: '0.005 mol' }).mos, true)
    assert.equal(kalitSolishtir('0.025 mol', { togriKalit: '0.005 mol' }).mos, false)
    assert.equal(kalitSolishtir('0 mol', { togriKalit: '0.005 mol' }).mos, false)
    assert.equal(kalitSolishtir('22.4 dm^3', { togriKalit: '22.4 L' }).mos, true)
    assert.equal(kalitSolishtir('6.02*10^{23}', { togriKalit: '6.02e23' }).mos, true)

    const mashqRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/mashq/route.js'), 'utf8')
    const reytingRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/reyting/route.js'), 'utf8')
    const authRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/auth/route.js'), 'utf8')
    const adminMasalaRoute = readFileSync(join(process.cwd(), 'app/api/admin/ilova-kurs/masala/route.js'), 'utf8')
    assert.ok(mashqRoute.includes('isBanned') && reytingRoute.includes('isBanned'))
    assert.ok(authRoute.includes('vaqtBoyichaTeng') && authRoute.includes('.catch(() => ({}))'))
    assert.ok(authRoute.includes('qr_boshla') && authRoute.includes('qr_tasdiqla') && authRoute.includes('qr_kod_tasdiqla'))
    assert.ok(adminMasalaRoute.includes('$transaction') && adminMasalaRoute.includes('toplamBor'))

    // 14. Kompyuterda QR orqali kirish, asosiy sayt havolasi va ilova ichidagi QR skaner
    const qrSahifa = readFileSync(join(process.cwd(), 'app/ilova/kurs/qr/[token]/page.js'), 'utf8')
    const authUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaAuthEkrani.jsx'), 'utf8')
    const profilUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaProfilBolimi.jsx'), 'utf8')
    const skanerModalUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaQrSkanerModal.jsx'), 'utf8')
    const boshSaytUi = readFileSync(join(process.cwd(), 'app/page.js'), 'utf8')
    assert.ok(qrSahifa.includes('qr_tasdiqla') && !/\bfetch\(/.test(qrSahifa) && !/[\u{1F300}-\u{1FAFF}]/u.test(qrSahifa))
    assert.ok(authUi.includes('QRCode.toDataURL') && authUi.includes('qr_boshla'))
    assert.ok(profilUi.includes('onQrSkanerOch') && profilUi.includes('Kompyuterda ochish'))
    assert.ok(skanerModalUi.includes('jsqr') && skanerModalUi.includes('startIdRef') && skanerModalUi.includes('RUXSAT_HOSTLAR'))
    assert.ok(boshSaytUi.includes('href="/ilova/kurs"'))

    const adminTolovRoute = readFileSync(join(process.cwd(), 'app/api/admin/ilova-kurs/tolov/route.js'), 'utf8')
    const adminKursRoute = readFileSync(join(process.cwd(), 'app/api/admin/ilova-kurs/route.js'), 'utf8')
    assert.ok(!/\badminUser\b/.test(adminTolovRoute) && adminTolovRoute.includes('adminUserId: user.id'))
    assert.ok(adminKursRoute.includes('sinovDarsChegarasi: null') && adminKursRoute.includes("manba: 'admin'"))

    // 15. Quiz/Masala avtomatik ochilishi, kurs_azo filtrlari, Masala qayta yechish + Bosqich-1 server himoyasi
    const holatRoute = readFileSync(join(process.cwd(), 'app/api/ilova/kurs/holat/route.js'), 'utf8')
    assert.ok(duelRoute.includes("manba !== 'kurs_azo'"))
    assert.ok(reytingRoute.includes("manba !== 'kurs_azo'"))
    assert.ok(holatRoute.includes("manba !== 'kurs_azo'"))
    assert.ok(masalaApi.includes('!dars.bosqich1.tugadi && toplam.majburiy'))
    assert.ok(masalaApi.includes('QAYTA_YECHISH_TEZLIK') && masalaApi.includes('avvalOtdi'))

    const masalaQaytaZanjir = darsZanjiriniHisobla({
      kurs: { id: 'ch2', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
      videolar: [
        { id: 'v18', kursId: 'ch2', darsRaqam: 18, bolim: 'dars', nomi: '18-dars nazariya', majburiyKorish: true },
        { id: 'v19', kursId: 'ch2', darsRaqam: 19, bolim: 'dars', nomi: '19-dars nazariya', majburiyKorish: true },
      ],
      masalaToplamlar: [
        { id: 'mt18', kursId: 'ch2', darsRaqam: 18, alohidaDars: true, nomi: 'Masala 18+', masalaSoni: 30, yashilMin: 26, majburiy: true },
      ],
      videoKorishMap: { v18: { tugallandi: true, foiz: 100 } },
      // Qayta yechish bosilgach otdi=false bo'ladi, lekin avvalOtdi=true 19-darsni qayta qulflab qo'ymaydi!
      masalaTopshiriqMap: { mt18: { yashilSoni: 0, otdi: false, providerMeta: { avvalOtdi: true } } },
      adminmi: false,
    })
    assert.equal(masalaQaytaZanjir[2].ochiq, true)

    // 16. Video pleyer mobil yotqizish (landscape) va kompyuterda uzluksiz davom ettirish himoyalari
    const videoLib = readFileSync(join(process.cwd(), 'lib/ilova-video.js'), 'utf8')
    const videoPleyerUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaVideoPleyer.jsx'), 'utf8')
    const videolarBolimUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaVideolarBolimi.jsx'), 'utf8')
    const kursIlovaUi = readFileSync(join(process.cwd(), 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')
    assert.ok(videoLib.includes('3 * 60 * 60'))
    assert.ok(videoPleyerUi.includes('sendBeacon') && videoPleyerUi.includes('wakeLock'))
    assert.ok(videoPleyerUi.includes('yotqizilganRef') && videoPleyerUi.includes('ekranAylantir'))
    assert.ok(videoPleyerUi.includes('ArrowLeft') && videoPleyerUi.includes('avtoTiklashUrindiRef'))
    assert.ok(holatRoute.includes('oxirgiFaolVideo'))
    assert.ok(kursIlovaUi.includes('oxirgiFaolVideo') && kursIlovaUi.includes('oynagaQaytdi'))
    assert.ok(videolarBolimUi.includes('max-w-4xl'))
  })
})

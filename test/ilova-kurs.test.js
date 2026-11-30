import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
  })
})

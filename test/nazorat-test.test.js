import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import robots from '../app/robots.js'
import nextConfig from '../next.config.mjs'
import {
  mijozNatijasiniTuz,
  mijozSavollariniTuz,
  nazoratAdminGetBajar,
  nazoratBankiniOqi,
  nazoratBoshlashBajar,
  nazoratCsvYasa,
  nazoratIpXeshi,
  nazoratIsmFamiliyaTekshir,
  nazoratJavoblarniTekshir,
  nazoratKirishKodiniTekshir,
  nazoratSozlamalari,
  nazoratStatistikasiniHisobla,
  nazoratTafsilotiniTuz,
  nazoratTartibYarat,
  nazoratTokenYarat,
  nazoratTokenniOch,
  nazoratniBahola,
} from '../lib/nazorat-test.js'

const SINOV_SIRI = 'sinov-uchun-maxfiy-kalit-32-belgidan-uzun'

function barchaFayllar(dir, natija = []) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name)
    if (d.isDirectory()) barchaFayllar(p, natija)
    else natija.push(p)
  }
  return natija
}

function soxtaNazoratDbYarat() {
  const yozuvlar = []
  let ketmaKet = 1

  const jadval = {
    async count({ where }) {
      return yozuvlar.filter((y) => {
        if (where.nazoratSlug && y.nazoratSlug !== where.nazoratSlug) return false
        if (where.holat && y.holat !== where.holat) return false
        if (where.ismKaliti && y.ismKaliti !== where.ismKaliti) return false
        if (where.ipXeshi && y.ipXeshi !== where.ipXeshi) return false
        if (where.boshlanganVaqt?.gte && y.boshlanganVaqt < where.boshlanganVaqt.gte) return false
        return true
      }).length
    },
    async create({ data }) {
      const yangi = {
        id: `u_${ketmaKet++}`,
        boshlanganVaqt: new Date(),
        ...data,
      }
      yozuvlar.push(yangi)
      return { id: yangi.id, boshlanganVaqt: yangi.boshlanganVaqt }
    },
    async findMany() {
      return [...yozuvlar]
    },
  }

  return {
    yozuvlar,
    nazoratUrinish: jadval,
    async $transaction(fn) {
      return fn({ nazoratUrinish: jadval })
    },
  }
}

describe('Kimyo 0 dan — 1-chorak yakuniy nazorati', () => {
  test('savollar bazasi 30 ta savol va 15 ta mavzudan iborat', () => {
    const bank = nazoratBankiniOqi()
    assert.equal(bank.savollar.length, 30)
    for (const s of bank.savollar) {
      assert.ok(s.id)
      assert.ok(s.savol.length > 5)
      assert.equal(s.variantlar.length, 4)
      assert.equal(new Set(s.variantlar).size, 4)
      assert.equal(s.togri, 0)
    }
  })

  test('ism va familiya kamida 2 ta harfdan iborat bo‘lishi shart va kalit birxillashtiriladi', () => {
    assert.equal(nazoratIsmFamiliyaTekshir('', 'Jabborov').ok, false)
    assert.equal(nazoratIsmFamiliyaTekshir('A', 'Jabborov').ok, false)
    assert.equal(nazoratIsmFamiliyaTekshir('Diyorbek', 'J').ok, false)
    assert.equal(nazoratIsmFamiliyaTekshir('1234', 'Jabborov').ok, false)

    const a = nazoratIsmFamiliyaTekshir('  O‘ktam ', 'Qo‘chqorov ')
    const b = nazoratIsmFamiliyaTekshir("o'ktam", "QO'CHQOROV")
    assert.equal(a.ok, true)
    assert.equal(b.ok, true)
    assert.equal(a.ismKaliti, b.ismKaliti)
  })

  test('kodsiz va noto‘g‘ri kod bilan boshlash rad etiladi; JDA1, jda1, Jda1 qabul qilinadi', async () => {
    const env = {
      NAZORAT_KIRISH_KODI: 'JDA1',
      NAZORAT_OTISH_MIN: '20',
      NAZORAT_KUNLIK_URINISH: '3',
      NAZORAT_IP_KUNLIK_URINISH: '30',
      AUTH_SECRET: SINOV_SIRI,
    }

    assert.equal(nazoratKirishKodiniTekshir('', env, SINOV_SIRI), false)
    assert.equal(nazoratKirishKodiniTekshir(null, env, SINOV_SIRI), false)
    assert.equal(nazoratKirishKodiniTekshir('JDA2', env, SINOV_SIRI), false)
    assert.equal(nazoratKirishKodiniTekshir('JDA1', env, SINOV_SIRI), true)
    assert.equal(nazoratKirishKodiniTekshir('jda1', env, SINOV_SIRI), true)
    assert.equal(nazoratKirishKodiniTekshir('  Jda1  ', env, SINOV_SIRI), true)

    const db = soxtaNazoratDbYarat()
    let xatoSanoq = 0
    const kodXatoQayd = async () => {
      xatoSanoq += 1
    }

    // Kodsiz yuborish
    const rKodsiz = await nazoratBoshlashBajar({
      tana: { ism: 'Ali', familiya: 'Valiyev' },
      ip: '198.51.100.10',
      db,
      env,
      maxfiyKalit: SINOV_SIRI,
      kodXatoQayd,
    })
    assert.equal(rKodsiz.status, 400)
    assert.equal((await rKodsiz.json()).error, 'Kirish kodi noto‘g‘ri')
    assert.equal(xatoSanoq, 1)

    // Noto'g'ri kod bilan yuborish
    const rXatoKod = await nazoratBoshlashBajar({
      tana: { kod: 'XATO99', ism: 'Ali', familiya: 'Valiyev' },
      ip: '198.51.100.10',
      db,
      env,
      maxfiyKalit: SINOV_SIRI,
      kodXatoQayd,
    })
    assert.equal(rXatoKod.status, 400)
    assert.equal((await rXatoKod.json()).error, 'Kirish kodi noto‘g‘ri')
    assert.equal(xatoSanoq, 2)

    // JDA1, jda1, Jda1 bilan 3 xil o'quvchi boshlay oladi
    for (const [idx, kodVariant] of ['JDA1', 'jda1', ' Jda1 '].entries()) {
      const rOk = await nazoratBoshlashBajar({
        tana: { kod: kodVariant, ism: `Talaba${['Bir', 'Ikki', 'Uch'][idx]}`, familiya: 'Sinov' },
        ip: '198.51.100.10',
        db,
        env,
        maxfiyKalit: SINOV_SIRI,
        kodXatoQayd,
      })
      assert.equal(rOk.status, 200, `Kod qabul qilinmadi: ${kodVariant}`)
    }
    assert.equal(xatoSanoq, 2)
  })

  test('kod mijoz fayllarida (app/nazorat/**) uchramaydi', () => {
    const mijozPapkasi = path.resolve('app/nazorat')
    const fayllar = barchaFayllar(mijozPapkasi)
    assert.ok(fayllar.length >= 2)

    for (const f of fayllar) {
      const matn = fs.readFileSync(f, 'utf8')
      assert.equal(/\bJDA1\b/i.test(matn), false, `Kirish kodi mijoz faylida topildi: ${f}`)
      assert.equal(matn.includes('NAZORAT_KIRISH_KODI'), false, `Env kaliti mijoz faylida: ${f}`)
      assert.equal(matn.includes('KIMYO0DAN_2CHORAK_TG_LINK'), false, `TG env kaliti mijozda: ${f}`)
      assert.equal(matn.includes('kimyo0dan-1-chorak.json'), false, `Savollar bazasi mijozda: ${f}`)
    }
  })

  test('admin API oddiy admin uchun 403, superadmin uchun 200 qaytaradi', async () => {
    const db = soxtaNazoratDbYarat()
    const req = new Request('https://www.jdakimyo.uz/api/admin/nazorat')

    const anonJavob = await nazoratAdminGetBajar(req, {
      authTekshir: async () => ({ authenticated: false, isAdmin: false, isSuperAdmin: false }),
      db,
    })
    assert.equal(anonJavob.status, 401)

    const oddiyAdminJavob = await nazoratAdminGetBajar(req, {
      authTekshir: async () => ({
        authenticated: true,
        isAdmin: true,
        isSuperAdmin: false,
        user: { id: 'a1', role: 'admin' },
      }),
      db,
    })
    assert.equal(oddiyAdminJavob.status, 403)

    const moderatorJavob = await nazoratAdminGetBajar(req, {
      authTekshir: async () => ({
        authenticated: true,
        isAdmin: true,
        isSuperAdmin: false,
        user: { id: 'm1', role: 'moderator' },
      }),
      db,
    })
    assert.equal(moderatorJavob.status, 403)

    const superadminJavob = await nazoratAdminGetBajar(req, {
      authTekshir: async () => ({
        authenticated: true,
        isAdmin: true,
        isSuperAdmin: true,
        user: { id: 's1', role: 'superadmin' },
      }),
      db,
    })
    assert.equal(superadminJavob.status, 200)
    const data = await superadminJavob.json()
    assert.ok('statistika' in data)
    assert.ok('urinishlar' in data)
  })

  test('bitta IP dan 4-o‘quvchi (boshqa ism bilan) to‘silmaydi, bitta ism bilan esa 4-urinish rad etiladi', async () => {
    const db = soxtaNazoratDbYarat()
    const env = {
      NAZORAT_KIRISH_KODI: 'JDA1',
      NAZORAT_OTISH_MIN: '20',
      NAZORAT_KUNLIK_URINISH: '3',
      NAZORAT_IP_KUNLIK_URINISH: '30',
      AUTH_SECRET: SINOV_SIRI,
    }
    const umumiyIp = '203.0.113.99'

    // 1-o'quvchi (Ali Valiyev) bitta IP dan 3 marta topshiradi -> uchalasi ham 200
    for (let i = 0; i < 3; i += 1) {
      const r = await nazoratBoshlashBajar({
        tana: { kod: 'JDA1', ism: 'Ali', familiya: 'Valiyev' },
        ip: umumiyIp,
        db,
        env,
        maxfiyKalit: SINOV_SIRI,
      })
      assert.equal(r.status, 200)
    }

    // Xuddi shu o'quvchining (Ali Valiyev) 4-urinishi RAD ETILADI (hatto boshqa IP dan kelsa ham)
    const rAli4 = await nazoratBoshlashBajar({
      tana: { kod: 'JDA1', ism: 'Ali', familiya: 'Valiyev' },
      ip: umumiyIp,
      db,
      env,
      maxfiyKalit: SINOV_SIRI,
    })
    assert.equal(rAli4.status, 429)

    // Shu Wi-Fi / CGNAT IP dagi 2, 3, 4 va 5-o'quvchilar (boshqa ism-familiya bilan) TO'SILMAYDI
    const boshqaTalabalar = [
      ['Malika', 'Karimova'],
      ['Bobur', 'Toshmatov'],
      ['Zarina', 'Rahimova'],
      ['Javohir', 'Ergashev'],
    ]
    for (const [ism, familiya] of boshqaTalabalar) {
      const r = await nazoratBoshlashBajar({
        tana: { kod: 'jda1', ism, familiya },
        ip: umumiyIp,
        db,
        env,
        maxfiyKalit: SINOV_SIRI,
      })
      assert.equal(r.status, 200, `${ism} ${familiya} bitta IP sabab to‘silib qoldi`)
    }
  })

  test('robots.js da /nazorat yo‘q, sahifa va API javobida X-Robots-Tag bor', async () => {
    const disallow = (robots().rules || []).flatMap((r) => r.disallow || [])
    for (const qoida of disallow) {
      assert.equal(
        qoida.includes('nazorat'),
        false,
        `robots.js da yashirin yo‘l oshkor qilingan: ${qoida}`,
      )
    }

    const barchaSarlavhalar = await nextConfig.headers()
    const nazoratQoida = barchaSarlavhalar.find((h) => h.source === '/nazorat/:path*')
    const nazoratApiQoida = barchaSarlavhalar.find((h) => h.source === '/api/nazorat/:path*')
    assert.ok(nazoratQoida, 'next.config.mjs da /nazorat/:path* uchun sarlavha yo‘q')
    assert.ok(nazoratApiQoida, 'next.config.mjs da /api/nazorat/:path* uchun sarlavha yo‘q')
    assert.deepEqual(nazoratQoida.headers, [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }])
    assert.deepEqual(nazoratApiQoida.headers, [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }])

    // API javobining o'zida ham X-Robots-Tag sarlavhasi borligini tekshiramiz
    const db = soxtaNazoratDbYarat()
    const apiRes = await nazoratBoshlashBajar({
      tana: { kod: 'xato', ism: 'Ali', familiya: 'Valiyev' },
      ip: '198.51.100.5',
      db,
      env: { NAZORAT_KIRISH_KODI: 'JDA1', AUTH_SECRET: SINOV_SIRI },
      maxfiyKalit: SINOV_SIRI,
    })
    assert.equal(apiRes.headers.get('x-robots-tag'), 'noindex, nofollow')
  })

  test('ikki urinishda savollar va variantlar tartibi aralashtiriladi va javob mijozga ketmaydi', () => {
    const bank = nazoratBankiniOqi()
    const u1 = nazoratTartibYarat(bank.savollar.length, 4)
    const u2 = nazoratTartibYarat(bank.savollar.length, 4)

    assert.equal(u1.savolTartibi.length, 30)
    assert.equal(new Set(u1.savolTartibi).size, 30)
    assert.notDeepEqual(
      { s: u1.savolTartibi, v: u1.variantTartibi },
      { s: u2.savolTartibi, v: u2.variantTartibi },
    )

    const mijoz = mijozSavollariniTuz(bank.savollar, u1.savolTartibi, u1.variantTartibi)
    assert.equal(mijoz.length, 30)
    for (const q of mijoz) {
      assert.equal('togri' in q, false)
      assert.equal('izoh' in q, false)
      assert.equal('id' in q, false)
      assert.equal(q.variantlar.length, 4)
    }
  })

  test('20 ta to‘g‘ri javobda O‘tdi va TG havola qaytadi, 19 tada O‘tmadi, havola qaytmaydi va otishMin dinamik', () => {
    const bank = nazoratBankiniOqi()
    const { savolTartibi, variantTartibi } = nazoratTartibYarat(30, 4)
    const tgMaxfiy = 'https://t.me/+MaxfiySinovHavolasi'

    const javob20 = savolTartibi.map((sIdx, k) => {
      const aslTogri = bank.savollar[sIdx].togri
      const togriEkranIndeks = variantTartibi[k].indexOf(aslTogri)
      if (k < 20) return togriEkranIndeks
      return (togriEkranIndeks + 1) % 4
    })

    const baho20 = nazoratniBahola({
      bankSavollar: bank.savollar,
      savolTartibi,
      variantTartibi,
      javoblar: javob20,
      otishMin: 20,
    })
    assert.equal(baho20.ball, 20)
    assert.equal(baho20.otdi, true)

    const mijoz20 = mijozNatijasiniTuz({
      urinish: { id: 'u20', ism: 'Ali', familiya: 'Valiyev' },
      baho: baho20,
      otishMin: 20,
      tgHavola: tgMaxfiy,
    })
    assert.equal(mijoz20.otdi, true)
    assert.equal(mijoz20.tgHavola, tgMaxfiy)
    assert.equal(mijoz20.otishMin, 20)
    assert.equal(mijoz20.otishFoiz, 67)

    const javob19 = [...javob20]
    javob19[19] = null

    const baho19 = nazoratniBahola({
      bankSavollar: bank.savollar,
      savolTartibi,
      variantTartibi,
      javoblar: javob19,
      otishMin: 24,
    })
    assert.equal(baho19.ball, 19)
    assert.equal(baho19.otdi, false)

    const mijoz19 = mijozNatijasiniTuz({
      urinish: { id: 'u19', ism: 'Ali', familiya: 'Valiyev' },
      baho: baho19,
      otishMin: 24,
      tgHavola: tgMaxfiy,
      qolganUrinish: 2,
    })
    assert.equal(mijoz19.otdi, false)
    assert.equal(mijoz19.otishMin, 24)
    assert.equal(mijoz19.otishFoiz, 80)
    assert.equal('tgHavola' in mijoz19, false)
    assert.equal(JSON.stringify(mijoz19).includes(tgMaxfiy), false)
    assert.equal(mijoz19.qolganUrinish, 2)
  })

  test('urinish tokeni, IP xeshi, admin statistikasi va UTF-8 BOM CSV to‘g‘ri ishlaydi', () => {
    const token = nazoratTokenYarat('urinish_123', SINOV_SIRI)
    assert.deepEqual(nazoratTokenniOch(token, SINOV_SIRI), { urinishId: 'urinish_123' })
    assert.equal(nazoratTokenniOch(`${token}x`, SINOV_SIRI), null)

    const xesh = nazoratIpXeshi('203.0.113.45', SINOV_SIRI)
    assert.ok(xesh && xesh.length === 64)
    assert.equal(xesh.includes('203.0.113.45'), false)

    const bank = nazoratBankiniOqi()
    const savolTartibi = Array.from({ length: 30 }, (_, i) => i)
    const variantTartibi = Array.from({ length: 30 }, () => [1, 0, 2, 3])
    const javoblar = Array.from({ length: 30 }, (_, i) => (i < 24 ? 1 : 0))

    const tafsilot = nazoratTafsilotiniTuz({
      bankSavollar: bank.savollar,
      savolTartibi,
      variantTartibi,
      javoblar,
    })
    assert.equal(tafsilot.length, 30)
    assert.equal(tafsilot[0].togri, true)
    assert.equal(tafsilot[29].togri, false)

    const stat = nazoratStatistikasiniHisobla(
      [{ ball: 24, foiz: 80, otdi: true, savolTartibi, variantTartibi, javoblar }],
      bank.savollar,
    )
    assert.equal(stat.jamiTopshirganlar, 1)
    assert.equal(stat.engKopXatoSavollar.length, 5)

    const csv = nazoratCsvYasa([
      {
        ism: '=Zararli',
        familiya: 'O‘quvchi',
        ball: 24,
        jamiSavollar: 30,
        foiz: 80,
        otdi: true,
        sarflanganSoniya: 415,
        yakunlanganVaqt: '2026-11-29T13:00:00Z',
      },
    ])
    assert.equal(csv.startsWith('\uFEFF'), true)
    assert.ok(csv.includes('"\'=Zararli"'))

    const s = nazoratSozlamalari({
      NAZORAT_OTISH_MIN: '22',
      NAZORAT_KUNLIK_URINISH: '4',
      NAZORAT_IP_KUNLIK_URINISH: '45',
      NAZORAT_KIRISH_KODI: ' JDA1 ',
    })
    assert.equal(s.otishMin, 22)
    assert.equal(s.kunlikUrinish, 4)
    assert.equal(s.ipKunlikUrinish, 45)
    assert.equal(s.kirishKodiSozlangan, true)
    assert.equal(nazoratJavoblarniTekshir(Array(30).fill(null), 30), true)
  })
})

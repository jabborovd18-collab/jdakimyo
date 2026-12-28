import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

import robots from '../app/robots.js'
import nextConfig from '../next.config.mjs'
import { kimyoMatnniLatexga } from '../lib/kimyo-matn-format.js'

const require = createRequire(import.meta.url)
const katex = require('katex')
require('katex/dist/contrib/mhchem.js')
import {
  SUKUT_TG_HAVOLA,
  SUKUT_VAQT_LIMITI_SONIYA,
  mijozNatijasiniTuz,
  mijozSavollarTahliliniTuz,
  mijozSavollariniTuz,
  nazoratAdminDeleteBajar,
  nazoratAdminGetBajar,
  nazoratBankiniOqi,
  nazoratBoshlashBajar,
  nazoratCsvYasa,
  nazoratIpXeshi,
  nazoratIsmFamiliyaTekshir,
  nazoratJavoblarniNormalla,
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

  const mosmi = (y, where = {}) => {
    if (where.id && y.id !== where.id) return false
    if (where.nazoratSlug && y.nazoratSlug !== where.nazoratSlug) return false
    if (where.holat && y.holat !== where.holat) return false
    if (where.otdi !== undefined && y.otdi !== where.otdi) return false
    if (where.ismKaliti && y.ismKaliti !== where.ismKaliti) return false
    if (where.ipXeshi && y.ipXeshi !== where.ipXeshi) return false
    if (where.boshlanganVaqt?.gte && y.boshlanganVaqt < where.boshlanganVaqt.gte) return false
    return true
  }

  const jadval = {
    async count({ where } = {}) {
      return yozuvlar.filter((y) => mosmi(y, where)).length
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
    async findMany({ where } = {}) {
      return yozuvlar.filter((y) => mosmi(y, where))
    },
    async deleteMany({ where } = {}) {
      let ochirilgan = 0
      for (let i = yozuvlar.length - 1; i >= 0; i -= 1) {
        if (mosmi(yozuvlar[i], where)) {
          yozuvlar.splice(i, 1)
          ochirilgan += 1
        }
      }
      return { count: ochirilgan }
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
  test('savollar bazasi 30 ta savol va 16 ta darsdan iborat', () => {
    const bank = nazoratBankiniOqi()
    assert.equal(bank.savollar.length, 30)
    const darslar = new Set(bank.savollar.map((s) => s.mavzu_raqami))
    assert.equal(darslar.size, 16)
    for (let i = 1; i <= 16; i += 1) {
      assert.equal(darslar.has(i), true, `${i}-dars savollari yetishmayapti`)
    }
    for (const s of bank.savollar) {
      assert.ok(s.id)
      assert.ok(s.savol.length > 5)
      assert.ok(s.izoh && s.izoh.length > 5)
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

    const c = nazoratIsmFamiliyaTekshir('Ali-', 'Karimov.')
    const d = nazoratIsmFamiliyaTekshir('Ali', 'Karimov')
    assert.equal(c.ok, true)
    assert.equal(d.ok, true)
    assert.equal(c.ismKaliti, d.ismKaliti)

    const norm = nazoratJavoblarniNormalla([0, 3, 9, -1, 'x', null], 6, 4)
    assert.deepEqual(norm, [0, 3, null, null, null, null])
    assert.equal(nazoratJavoblarniNormalla(null, 5, 4).length, 5)
  })

  test('kodsiz va noto‘g‘ri kod bilan boshlash rad etiladi; JDA1, jda1, Jda1 qabul qilinadi va taymer qaytadi', async () => {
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
      const body = await rOk.json()
      assert.equal(body.vaqtLimitiSoniya, SUKUT_VAQT_LIMITI_SONIYA)
      assert.equal(body.vaqtLimitiDaqiqa, 30)
      assert.ok(body.tugashVaqti)
      assert.ok(body.serverHozir)
    }
    assert.equal(xatoSanoq, 2)
  })

  test('kod va maxfiy TG havola mijoz fayllarida (app/nazorat/**) uchramaydi', () => {
    const mijozPapkasi = path.resolve('app/nazorat')
    const fayllar = barchaFayllar(mijozPapkasi)
    assert.ok(fayllar.length >= 2)

    for (const f of fayllar) {
      const matn = fs.readFileSync(f, 'utf8')
      assert.equal(/\bJDA1\b/i.test(matn), false, `Kirish kodi mijoz faylida topildi: ${f}`)
      assert.equal(matn.includes('NAZORAT_KIRISH_KODI'), false, `Env kaliti mijoz faylida: ${f}`)
      assert.equal(matn.includes('KIMYO0DAN_2CHORAK_TG_LINK'), false, `TG env kaliti mijozda: ${f}`)
      assert.equal(matn.includes('YcPNh-DxBSk5Zjcy'), false, `TG havola mijozda: ${f}`)
      assert.equal(matn.includes('kimyo0dan-1-chorak.json'), false, `Savollar bazasi mijozda: ${f}`)
    }
  })

  test('admin GET va DELETE faqat superadmin uchun ochiq (oddiy admin 403)', async () => {
    const db = soxtaNazoratDbYarat()
    await db.nazoratUrinish.create({
      data: { nazoratSlug: 'kimyo0dan-1-chorak', ism: 'Ali', familiya: 'Valiyev', holat: 'yakunlandi', ball: 22, otdi: true },
    })
    await db.nazoratUrinish.create({
      data: { nazoratSlug: 'kimyo0dan-1-chorak', ism: 'Zarina', familiya: 'Karimova', holat: 'yakunlandi', ball: 15, otdi: false },
    })

    const req = new Request('https://www.jdakimyo.uz/api/admin/nazorat')
    const anonAuth = async () => ({ authenticated: false, isAdmin: false, isSuperAdmin: false })
    const adminAuth = async () => ({
      authenticated: true,
      isAdmin: true,
      isSuperAdmin: false,
      user: { id: 'a1', role: 'admin' },
    })
    const superAuth = async () => ({
      authenticated: true,
      isAdmin: true,
      isSuperAdmin: true,
      user: { id: 's1', role: 'superadmin' },
    })

    assert.equal((await nazoratAdminGetBajar(req, { authTekshir: anonAuth, db })).status, 401)
    assert.equal((await nazoratAdminGetBajar(req, { authTekshir: adminAuth, db })).status, 403)
    assert.equal((await nazoratAdminGetBajar(req, {
      authTekshir: async () => ({ authenticated: true, isAdmin: true, isSuperAdmin: false, user: { id: 'm1', role: 'moderator' } }),
      db,
    })).status, 403)

    const superadminJavob = await nazoratAdminGetBajar(req, { authTekshir: superAuth, db })
    assert.equal(superadminJavob.status, 200)
    const data = await superadminJavob.json()
    assert.ok('statistika' in data)
    assert.ok('urinishlar' in data)
    assert.ok('otganlarRoyxati' in data)
    assert.equal(data.sozlamalar.vaqtLimitiDaqiqa, 30)

    // DELETE ruxsatlari
    const delSingleReq = new Request('https://www.jdakimyo.uz/api/admin/nazorat?id=u_1', { method: 'DELETE' })
    assert.equal((await nazoratAdminDeleteBajar(delSingleReq, { authTekshir: anonAuth, db })).status, 401)
    assert.equal((await nazoratAdminDeleteBajar(delSingleReq, { authTekshir: adminAuth, db })).status, 403)
    assert.equal((await nazoratAdminDeleteBajar(delSingleReq, { authTekshir: superAuth, db })).status, 200)
    assert.equal(db.yozuvlar.length, 1)

    // Bulk DELETE tasdiqsiz 400, tasdiq bilan 200
    const delAllNoConfirm = new Request('https://www.jdakimyo.uz/api/admin/nazorat?hammasi=1', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasdiq: 'XATO' }),
    })
    assert.equal((await nazoratAdminDeleteBajar(delAllNoConfirm, { authTekshir: superAuth, db })).status, 400)
    assert.equal(db.yozuvlar.length, 1)

    const delAllOk = new Request('https://www.jdakimyo.uz/api/admin/nazorat?hammasi=1', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasdiq: 'TOZALASH' }),
    })
    const delAllRes = await nazoratAdminDeleteBajar(delAllOk, { authTekshir: superAuth, db })
    assert.equal(delAllRes.status, 200)
    assert.equal((await delAllRes.json()).ochirildi, 1)
    assert.equal(db.yozuvlar.length, 0)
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

    const rAli4 = await nazoratBoshlashBajar({
      tana: { kod: 'JDA1', ism: 'Ali', familiya: 'Valiyev' },
      ip: umumiyIp,
      db,
      env,
      maxfiyKalit: SINOV_SIRI,
    })
    assert.equal(rAli4.status, 429)

    for (const [ism, familiya] of [
      ['Malika', 'Karimova'],
      ['Bobur', 'Toshmatov'],
      ['Zarina', 'Rahimova'],
      ['Javohir', 'Ergashev'],
    ]) {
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

  test('o‘tmagan o‘quvchiga savollarTahlilida to‘g‘ri javob va izoh yashiriladi; o‘tganiga to‘liq beriladi', () => {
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
      urinish: {
        id: 'u20',
        ism: 'Ali',
        familiya: 'Valiyev',
        savolTartibi,
        variantTartibi,
        javoblar: javob20,
      },
      baho: baho20,
      otishMin: 20,
      tgHavola: tgMaxfiy,
      bankSavollar: bank.savollar,
    })
    assert.equal(mijoz20.otdi, true)
    assert.equal(mijoz20.tgHavola, tgMaxfiy)
    assert.equal(mijoz20.otishMin, 20)
    assert.equal(mijoz20.otishFoiz, 67)
    assert.equal(mijoz20.savollarTahlili.length, 30)
    assert.ok(mijoz20.savollarTahlili[25].togriMatn)
    assert.ok(mijoz20.savollarTahlili[25].togriHarf)
    assert.ok(mijoz20.savollarTahlili[25].izoh)

    const javob19 = [...javob20]
    javob19[19] = null

    const baho19 = nazoratniBahola({
      bankSavollar: bank.savollar,
      savolTartibi,
      variantTartibi,
      javoblar: javob19,
      otishMin: 20,
    })
    assert.equal(baho19.ball, 19)
    assert.equal(baho19.javobsizSoni, 1)
    assert.equal(baho19.otdi, false)

    const mijoz19 = mijozNatijasiniTuz({
      urinish: {
        id: 'u19',
        ism: 'Ali',
        familiya: 'Valiyev',
        savolTartibi,
        variantTartibi,
        javoblar: javob19,
      },
      baho: baho19,
      otishMin: 20,
      tgHavola: tgMaxfiy,
      qolganUrinish: 2,
      bankSavollar: bank.savollar,
    })
    assert.equal(mijoz19.otdi, false)
    assert.equal('tgHavola' in mijoz19, false)
    assert.equal(JSON.stringify(mijoz19).includes(tgMaxfiy), false)
    assert.equal(mijoz19.qolganUrinish, 2)
    assert.equal(mijoz19.savollarTahlili.length, 30)
    for (const q of mijoz19.savollarTahlili) {
      assert.equal('togriMatn' in q, false)
      assert.equal('togriHarf' in q, false)
      assert.equal('izoh' in q, false)
    }

    const togridanTahlil = mijozSavollarTahliliniTuz({
      bankSavollar: bank.savollar,
      savolTartibi,
      variantTartibi,
      javoblar: javob19,
      otdi: false,
    })
    assert.equal('togriMatn' in togridanTahlil[0], false)
  })

  test('urinish tokeni, IP xeshi, 16 dars statistikasi, ball taqsimoti va UTF-8 BOM CSV to‘g‘ri ishlaydi', () => {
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
      [
        {
          ism: 'Ali',
          familiya: 'Valiyev',
          ismKaliti: 'ali valiyev',
          ball: 24,
          foiz: 80,
          otdi: true,
          sarflanganSoniya: 600,
          savolTartibi,
          variantTartibi,
          javoblar,
        },
      ],
      bank.savollar,
      2,
    )
    assert.equal(stat.jamiTopshirganlar, 1)
    assert.equal(stat.faolUrinishlarSoni, 2)
    assert.equal(stat.noyobOquvchilar, 1)
    assert.equal(stat.noyobOtganlar, 1)
    assert.equal(stat.ortachaVaqtSoniya, 600)
    assert.equal(stat.ballTaqsimoti.length, 5)
    assert.equal(stat.mavzuStatistika.length, 16)
    assert.equal(stat.barchaSavollarStat.length, 30)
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
        boshlanganVaqt: '2026-11-29T12:50:00Z',
        yakunlanganVaqt: '2026-11-29T13:00:00Z',
      },
    ])
    assert.equal(csv.startsWith('\uFEFF'), true)
    assert.ok(csv.includes('"\'=Zararli"'))

    const sDefault = nazoratSozlamalari({ NAZORAT_KIRISH_KODI: 'JDA1' })
    assert.equal(sDefault.tgHavola, SUKUT_TG_HAVOLA)
    assert.equal(sDefault.vaqtLimitiDaqiqa, 30)
    assert.equal(sDefault.vaqtLimitiSoniya, 1800)

    const s = nazoratSozlamalari({
      NAZORAT_OTISH_MIN: '22',
      NAZORAT_KUNLIK_URINISH: '4',
      NAZORAT_IP_KUNLIK_URINISH: '45',
      NAZORAT_VAQT_LIMITI_DAQ: '40',
      NAZORAT_KIRISH_KODI: ' JDA1 ',
    })
    assert.equal(s.otishMin, 22)
    assert.equal(s.kunlikUrinish, 4)
    assert.equal(s.ipKunlikUrinish, 45)
    assert.equal(s.vaqtLimitiDaqiqa, 40)
    assert.equal(s.vaqtLimitiSoniya, 2400)
    assert.equal(s.kirishKodiSozlangan, true)
    assert.equal(nazoratJavoblarniTekshir(Array(30).fill(null), 30), true)
  })

  test('barcha 30 ta savol, 120 ta variant va 30 ta izoh KaTeX/mhchem da 0 xato bilan render bo‘ladi (Al₂(SO₄)₃ bilan)', () => {
    const bank = nazoratBankiniOqi()
    for (const s of bank.savollar) {
      const maydonlar = [
        ['savol', s.savol],
        ['izoh', s.izoh],
        ...s.variantlar.map((v, i) => [`v${i}`, v]),
      ]
      for (const [nom, matn] of maydonlar) {
        const latex = kimyoMatnniLatexga(matn)
        for (const m of latex.matchAll(/\$([^$]+)\$/g)) {
          assert.doesNotThrow(
            () => katex.renderToString(m[1], { throwOnError: true }),
            `KaTeX xatosi: ${s.id}.${nom} => ${m[1]}`,
          )
        }
      }
    }

    const al2so4 = kimyoMatnniLatexga('Al₂(SO₄)₃ formulasida')
    assert.equal(al2so4, '$\\ce{Al2(SO4)3}$ formulasida')
    assert.equal(kimyoMatnniLatexga('CuSO₄·5H₂O kristallogidrat'), '$\\ce{CuSO4·5H2O}$ kristallogidrat')
    assert.equal(kimyoMatnniLatexga('3H₂O yozuvida'), '$\\ce{3H2O}$ yozuvida')
    assert.equal(kimyoMatnniLatexga('uglerod (¹²C) va geliy (⁴He)'), 'uglerod ($\\ce{^{12}C}$) va geliy ($\\ce{^{4}He}$)')
    assert.equal(kimyoMatnniLatexga('M(O₂) = 2 × 16 = 32 g/mol'), '$M(\\ce{O2}) = 2  \\times  16 = 32\\,\\text{g/mol}$')
  })
})

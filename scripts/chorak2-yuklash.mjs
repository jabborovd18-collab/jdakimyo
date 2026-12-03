// scripts/chorak2-yuklash.mjs
// 2-chorak "xomashyo" papkasini (D:\Desktop\Kimyo 0 dan\02_chorak\<dars_papka>) tekshirib,
// Admin paneldan o'tirmasdan to'g'ridan-to'g'ri R2 + Vercel Blob + PostgreSQL bazasiga yuklaydi.
//
// Foydalanish:
//   node --env-file-if-exists=.env.local --env-file-if-exists=.env scripts/chorak2-yuklash.mjs "D:\Desktop\Kimyo 0 dan\02_chorak\17_dars_pogonachalar_orbitallar"
//   node --env-file-if-exists=.env.local --env-file-if-exists=.env scripts/chorak2-yuklash.mjs "D:\Desktop\Kimyo 0 dan\02_chorak\18_masala_17_18_mavzular" --apply
//
// QO'SHIMCHA BAYROQLAR:
//   --apply        Haqiqiy R2/Blob upload va DB yozishni bajaradi (busiz faqat qattiq audit/dry-run qiladi)
//   --dars 18      Dars raqamini qo'lda belgilash (masalan papka nomidan avtomatik ololmasa)
//   --masala       Masala darsi (18+ kabi alohidaDars = true) ekanini majburiy belgilash
//   --kurs <slug>  Kurs slugi (standart: kimyo-0-dan-2-chorak)
//   --force-video  Avvalgi video bilan hajmi teng bo'lsa ham R2 ga qayta yuklash
//   --force-pdf    Avvalgi PDF bo'lsa ham Blob ga qayta yuklash

import fs from 'node:fs'
import path from 'node:path'
import { PrismaClient } from '@prisma/client'
import { put } from '@vercel/blob'
import { PDFDocument } from 'pdf-lib'
import { savollarniNormallashtir, slugYasa } from '../lib/ilova-kurs.js'
import { kalitdanSonVaBirlik, usulVaqtKodlariniNormallashtir } from '../lib/ilova-masala-v1.js'
import { r2ImzolanganHavola, r2KalitYasa, r2KonfigOl } from '../lib/ilova-video.js'

const prisma = new PrismaClient()

function argsOqi(argv) {
  const opts = {
    papka: '',
    apply: false,
    darsRaqam: null,
    masala: null,
    kursSlug: 'kimyo-0-dan-2-chorak',
    forceVideo: false,
    forcePdf: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--apply') opts.apply = true
    else if (a === '--masala') opts.masala = true
    else if (a === '--nazariya') opts.masala = false
    else if (a === '--force-video') opts.forceVideo = true
    else if (a === '--force-pdf') opts.forcePdf = true
    else if (a === '--dars' && argv[i + 1]) {
      opts.darsRaqam = parseInt(argv[i + 1], 10)
      i += 1
    } else if (a === '--kurs' && argv[i + 1]) {
      opts.kursSlug = String(argv[i + 1]).trim()
      i += 1
    } else if (!a.startsWith('--') && !opts.papka) {
      opts.papka = a
    }
  }
  return opts
}

function htmlBormi(s) {
  return /<\s*\/?\s*(sub|sup|b|i|strong|em|br|p|div|span)\b/i.test(String(s || ''))
}

function bankAudit(xomSavollar) {
  const tek = savollarniNormallashtir(xomSavollar)
  if (!tek.ok) return { ok: false, xatolar: [tek.xato], ogohlantirishlar: [], savollar: [] }

  const savollar = tek.savollar
  const xatolar = []
  const ogohlantirishlar = []
  const harfSanoq = { a: 0, b: 0, c: 0, d: 0, boshqa: 0 }
  let engUzunTogriSoni = 0

  if (savollar.length < 30) {
    ogohlantirishlar.push(`Savollar soni ${savollar.length} ta (standart 40 talik baza bo'lishi tavsiya etiladi).`)
  }

  for (let i = 0; i < savollar.length; i += 1) {
    const s = savollar[i]
    const n = i + 1
    if (htmlBormi(s.matn) || htmlBormi(s.izoh)) {
      xatolar.push(`${n}-savol matni yoki izohida HTML teg (<sub>/<sup>/<b>) bor. Faqat KaTeX ishlating.`)
    }

    const harf = String(s.togriId || '').toLowerCase()
    if (harf in harfSanoq) harfSanoq[harf] += 1
    else harfSanoq.boshqa += 1

    let togriUzunlik = 0
    const chalgUzunliklar = []
    for (const v of s.variantlar || []) {
      const m = String(v.matn || '')
      if (htmlBormi(m)) {
        xatolar.push(`${n}-savol "${v.id}" variantida HTML teg bor.`)
      }
      if (/^[A-D]\)\s*/.test(m)) {
        ogohlantirishlar.push(`${n}-savol "${v.id}" variantida "A)" prefiksi qolib ketgan.`)
      }
      if (v.id === s.togriId) {
        togriUzunlik = m.length
        if (/\([^)]{18,}\)/.test(m) || m.includes('!')) {
          xatolar.push(`${n}-savol to'g'ri javobida tushuntirish qavsi yoki "!" bor ("${m.slice(0, 50)}...") — izohni "izoh" maydoniga oling.`)
        }
      } else {
        chalgUzunliklar.push(m.length)
        if (/^(nolga teng|hech qachon|umuman mavjud emas)$/i.test(m.trim())) {
          ogohlantirishlar.push(`${n}-savol chalg'ituvchisi juda yaqqol kuchsiz: "${m}".`)
        }
      }
    }

    if (chalgUzunliklar.length > 0) {
      const maxChalg = Math.max(...chalgUzunliklar)
      const ortChalg = chalgUzunliklar.reduce((a, b) => a + b, 0) / chalgUzunliklar.length
      if (togriUzunlik > maxChalg + 6) engUzunTogriSoni += 1
      if (ortChalg >= 4 && togriUzunlik > ortChalg * 1.9 && togriUzunlik - ortChalg > 18) {
        ogohlantirishlar.push(`${n}-savolda to'g'ri variant chalg'ituvchilardan ancha uzun (${togriUzunlik} vs o'rtacha ${Math.round(ortChalg)} belgi).`)
      }
    }
  }

  const engUzunUlush = savollar.length > 0 ? engUzunTogriSoni / savollar.length : 0
  if (savollar.length >= 10 && engUzunUlush > 0.45) {
    xatolar.push(`UZUN JAVOB BAGI: ${engUzunTogriSoni}/${savollar.length} ta (${Math.round(engUzunUlush * 100)}%) savolda to'g'ri javob eng uzun variant bo'lib qolgan.`)
  }

  return {
    ok: xatolar.length === 0,
    xatolar,
    ogohlantirishlar,
    harfSanoq,
    engUzunTogriSoni,
    savollar,
  }
}

function masalaAudit(tezkorMassiv, metodikaObj) {
  const xatolar = []
  const ogohlantirishlar = []

  if (!Array.isArray(tezkorMassiv) || tezkorMassiv.length === 0) {
    return { ok: false, xatolar: ['tezkor_import.json bo‘sh yoki array emas.'], ogohlantirishlar, normMasalalar: [], normUsullar: [], uslubYoriqnomasi: '' }
  }

  const normUsullar = usulVaqtKodlariniNormallashtir(metodikaObj?.usullar || [])
  const uslubYoriqnomasi = typeof metodikaObj?.uslubYoriqnomasi === 'string'
    ? metodikaObj.uslubYoriqnomasi.trim()
    : ''

  if (uslubYoriqnomasi.length < 150) {
    ogohlantirishlar.push(`uslubYoriqnomasi juda qisqa (${uslubYoriqnomasi.length} belgi). Daftar tekshiruvchi SI ga doimiylar va xatolarni batafsilroq yozing.`)
  }
  if (normUsullar.length === 0) {
    ogohlantirishlar.push('vaqt_kodlari_va_metodika.json da 1..10 usullar vaqt kodi bo‘sh.')
  } else if (normUsullar.every((u) => u.startSec === 0)) {
    ogohlantirishlar.push('Usullar nomlari kiritilgan, lekin startSec hali 0 turibdi (video taymstampi keyinroq bog‘lanadi).')
  }

  const normMasalalar = []
  const korilganRaqam = new Set()
  for (let i = 0; i < tezkorMassiv.length; i += 1) {
    const m = tezkorMassiv[i] || {}
    const raqam = Math.max(1, Math.min(200, Number(m.raqam ?? m.n ?? i + 1) || i + 1))
    if (korilganRaqam.has(raqam)) {
      xatolar.push(`${raqam}-masala raqami takrorlangan.`)
    }
    korilganRaqam.add(raqam)

    const shartMatn = String(m.shartMatn || m.savol || '').trim()
    const togriKalit = String(m.togriKalit || m.kalit || '').trim()
    const daftarYechimMatn = String(m.daftarYechimMatn || m.yechim || '').trim()

    if (!togriKalit) xatolar.push(`${raqam}-masalada togriKalit bo'sh.`)
    if (htmlBormi(shartMatn) || htmlBormi(togriKalit) || htmlBormi(daftarYechimMatn)) {
      xatolar.push(`${raqam}-masalada HTML teg qolib ketgan (<sub>/<sup>/<b>).`)
    }
    if (!daftarYechimMatn) {
      ogohlantirishlar.push(`${raqam}-masalada so'nggi chora daftarYechimMatn bo'sh.`)
    }

    const parsed = kalitdanSonVaBirlik(togriKalit)
    normMasalalar.push({
      raqam,
      usulRaqami: Math.max(1, Math.min(20, Number(m.usulRaqami ?? m.tur ?? 1) || 1)),
      shartMatn: shartMatn.slice(0, 4000) || null,
      togriKalit: togriKalit.slice(0, 500),
      muqobilKalitlar: Array.isArray(m.muqobilKalitlar) ? m.muqobilKalitlar.map((x) => String(x).trim()).filter(Boolean) : [],
      asosiySon: parsed.asosiySon,
      birlik: parsed.birlik || null,
      ruxsatXatoFoiz: Math.max(0.1, Math.min(25, Number(m.ruxsatXatoFoiz) || 2)),
      namunaMasalasi: m.namunaMasalasi ? String(m.namunaMasalasi).trim().slice(0, 2000) : null,
      daftarYechimMatn: daftarYechimMatn.slice(0, 8000) || null,
      daftarYechimRasmUrl: m.daftarYechimRasmUrl ? String(m.daftarYechimRasmUrl).trim().slice(0, 1000) : null,
    })
  }

  return {
    ok: xatolar.length === 0,
    xatolar,
    ogohlantirishlar,
    normMasalalar,
    normUsullar,
    uslubYoriqnomasi,
  }
}

function papkadanFayllarniTop(papka, isMasala) {
  const entries = fs.readdirSync(papka, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name)
  const top = (kandidatlar) => {
    for (const k of kandidatlar) {
      const hit = entries.find((f) => f.toLowerCase() === k.toLowerCase())
      if (hit) return path.join(papka, hit)
    }
    return null
  }
  const regexTop = (re) => {
    const hit = entries.find((f) => re.test(f))
    return hit ? path.join(papka, hit) : null
  }

  const videoPath = regexTop(/^Kimyo_0_dan_.*\.mp4$/i) || regexTop(/\.mp4$/i)
  const pdfPath = isMasala
    ? (top(['masalalar.pdf', '30_ta_masala.pdf']) || regexTop(/masala.*\.pdf$/i) || regexTop(/\.pdf$/i))
    : (top(['nazariya.pdf', 'qollanma.pdf']) || regexTop(/qollanma.*\.pdf$/i) || regexTop(/\.pdf$/i))

  return {
    videoPath,
    pdfPath,
    bankPath: top(['savollar_banki.json']),
    metodikaPath: top(['vaqt_kodlari_va_metodika.json', 'vaqt_kodlari.json']),
    tezkorPath: top(['tezkor_import.json']) || regexTop(/masalalar_30_ta\.json$/i),
  }
}

async function r2GaYuklash(videoPath, kursSlug, darsRaqam, bolim) {
  const konfig = r2KonfigOl()
  if (!konfig.tayyor) throw new Error('R2 kalitlari (.env) sozlanmagan.')

  const stat = fs.statSync(videoPath)
  const r2Kalit = r2KalitYasa({
    kursSlug,
    darsRaqam,
    turRaqami: bolim === 'dars' ? 0 : 1,
    faylNomi: path.basename(videoPath),
  })
  const putUrl = r2ImzolanganHavola({
    method: 'PUT',
    kalit: r2Kalit,
    muddatSoniya: 3600,
    konfig,
  })
  const buf = fs.readFileSync(videoPath)
  const res = await fetch(putUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(buf.length) },
    body: buf,
  })
  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    throw new Error(`R2 PUT xatosi (${res.status}): ${txt.slice(0, 300)}`)
  }
  return { r2Kalit, hajmBayt: stat.size }
}

async function pdfBlobGaYuklash(pdfPath, kursId, darsRaqam, tag) {
  const baytlar = fs.readFileSync(pdfPath)
  let betlarSoni = 1
  try {
    const doc = await PDFDocument.load(baytlar, { ignoreEncryption: true })
    betlarSoni = Math.max(1, doc.getPageCount())
  } catch {}
  const blob = await put(`ilova-kurs/qollanmalar/${kursId}_d${darsRaqam}_${tag}_${Date.now()}.pdf`, baytlar, {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/pdf',
  })
  return { faylUrl: blob.url, betlarSoni }
}

async function main() {
  const opts = argsOqi(process.argv.slice(2))
  if (!opts.papka || !fs.existsSync(opts.papka)) {
    console.error('Xato: Dars papkasi topilmadi ->', opts.papka || '(bosh)')
    process.exit(1)
  }

  const papkaNomi = path.basename(opts.papka)
  const darsMatch = papkaNomi.match(/^(\d{1,3})(?:_|a\b|\+|\s*-|\s)/i)
  const darsRaqam = opts.darsRaqam ?? (darsMatch ? parseInt(darsMatch[1], 10) : 0)
  const isMasala = opts.masala !== null ? opts.masala : /masala|^\d+a\b/i.test(papkaNomi)
  if (!darsRaqam) {
    console.error('Xato: Dars raqamini aniqlab bo‘lmadi (--dars N bering).')
    process.exit(1)
  }

  const fayllar = papkadanFayllarniTop(opts.papka, isMasala)
  console.log(`\n=== JDA KIMYO TO'G'RIDAN-TO'G'RI DARS YUKLASH (${opts.apply ? 'REAL YOZISH' : 'DRY-RUN AUDIT'}) ===`)
  console.log(`Papka: ${opts.papka}`)
  console.log(`Dars: ${darsRaqam}-dars (${isMasala ? 'MASALA' : 'NAZARIYA'}) | Kurs: ${opts.kursSlug}`)
  console.log('Topilgan xomashyo:', {
    video: fayllar.videoPath ? `${path.basename(fayllar.videoPath)} (${(fs.statSync(fayllar.videoPath).size / 1024 / 1024).toFixed(1)} MB)` : null,
    pdf: fayllar.pdfPath ? path.basename(fayllar.pdfPath) : null,
    savollar_banki: fayllar.bankPath ? path.basename(fayllar.bankPath) : null,
    vaqt_kodlari_metodika: fayllar.metodikaPath ? path.basename(fayllar.metodikaPath) : null,
    tezkor_import: fayllar.tezkorPath ? path.basename(fayllar.tezkorPath) : null,
  })

  let umumiyXato = false

  let bankNatija = null
  if (fayllar.bankPath) {
    const rawBank = JSON.parse(fs.readFileSync(fayllar.bankPath, 'utf8'))
    bankNatija = bankAudit(rawBank)
    console.log('\n[Quiz Banki Audit]', {
      ok: bankNatija.ok,
      soni: bankNatija.savollar.length,
      taqsimot: bankNatija.harfSanoq,
      engUzunTogriSoni: bankNatija.engUzunTogriSoni,
    })
    bankNatija.xatolar.forEach((x) => console.error('  XATO:', x))
    bankNatija.ogohlantirishlar.forEach((w) => console.warn('  OGOHLANTIRISH:', w))
    if (!bankNatija.ok) umumiyXato = true
  }

  let masalaNatija = null
  if (isMasala && fayllar.tezkorPath) {
    const rawTezkor = JSON.parse(fs.readFileSync(fayllar.tezkorPath, 'utf8'))
    const rawMetodika = fayllar.metodikaPath ? JSON.parse(fs.readFileSync(fayllar.metodikaPath, 'utf8')) : {}
    masalaNatija = masalaAudit(rawTezkor, rawMetodika)
    console.log('\n[Masala Audit]', {
      ok: masalaNatija.ok,
      masalalarSoni: masalaNatija.normMasalalar.length,
      usullarSoni: masalaNatija.normUsullar.length,
      uslubYoriqnomasiBelgi: masalaNatija.uslubYoriqnomasi.length,
    })
    masalaNatija.xatolar.forEach((x) => console.error('  XATO:', x))
    masalaNatija.ogohlantirishlar.forEach((w) => console.warn('  OGOHLANTIRISH:', w))
    if (!masalaNatija.ok) umumiyXato = true
  }

  if (umumiyXato) {
    console.error('\n❌ Auditda jiddiy xatolar topildi. Avval xomashyoni tozalang (--apply bloklandi).')
    process.exit(1)
  }

  if (!opts.apply) {
    console.log('\n✅ Audit muvaffaqiyatli! Baza va R2 ga real yozish uchun `--apply` qo‘shib ishga tushiring.')
    return
  }

  const kurs = await prisma.kurs.findUnique({ where: { slug: opts.kursSlug } })
  if (!kurs) throw new Error(`Kurs topilmadi: ${opts.kursSlug}`)

  // 1) Video -> R2 + KursVideo
  if (fayllar.videoPath) {
    const bolim = isMasala ? 'usul' : 'dars'
    const turRaqami = bolim === 'dars' ? 0 : 1
    const hajmBayt = fs.statSync(fayllar.videoPath).size
    const mavjudVid = await prisma.kursVideo.findFirst({
      where: { kursId: kurs.id, darsRaqam, bolim },
      orderBy: { createdAt: 'asc' },
    })

    if (mavjudVid && mavjudVid.hajmBayt === hajmBayt && !opts.forceVideo) {
      console.log(`⏭ Video avvaldan yuklangan (${mavjudVid.r2Kalit}), qayta yuklanmadi.`)
    } else {
      console.log('⬆ Video Cloudflare R2 ga yuklanmoqda...')
      const yuk = await r2GaYuklash(fayllar.videoPath, kurs.slug, darsRaqam, bolim)
      const videoNomi = isMasala ? `${darsRaqam}+ Masala darsi (umumiy video)` : `${darsRaqam}-dars nazariya videosi`
      if (mavjudVid) {
        await prisma.kursVideo.update({
          where: { id: mavjudVid.id },
          data: { r2Kalit: yuk.r2Kalit, hajmBayt: yuk.hajmBayt, nomi: videoNomi, holat: 'faol', turRaqami },
        })
      } else {
        await prisma.kursVideo.create({
          data: {
            kursId: kurs.id,
            darsRaqam,
            turRaqami,
            bolim,
            nomi: videoNomi,
            manbaTuri: 'r2',
            r2Kalit: yuk.r2Kalit,
            hajmBayt: yuk.hajmBayt,
            holat: 'faol',
            tartib: darsRaqam,
          },
        })
      }
      console.log(`✅ Video saqlandi: ${yuk.r2Kalit}`)
    }
  }

  // 2) PDF -> Vercel Blob + KursQollanma / Masala pdfUrl
  let yuklanganPdf = null
  if (fayllar.pdfPath) {
    if (!isMasala) {
      const mavjudQ = await prisma.kursQollanma.findFirst({
        where: { kursId: kurs.id, darsRaqam },
      })
      if (mavjudQ && !opts.forcePdf) {
        console.log(`⏭ Qo'llanma PDF avvaldan bor (${mavjudQ.nomi}), --force-pdf bilan yangilanadi.`)
      } else {
        console.log("⬆ Nazariya PDF Vercel Blob ga yuklanmoqda...")
        yuklanganPdf = await pdfBlobGaYuklash(fayllar.pdfPath, kurs.id, darsRaqam, 'nazariya')
        if (mavjudQ) {
          await prisma.kursQollanma.update({
            where: { id: mavjudQ.id },
            data: { faylUrl: yuklanganPdf.faylUrl, betlarSoni: yuklanganPdf.betlarSoni, holat: 'faol' },
          })
        } else {
          await prisma.kursQollanma.create({
            data: {
              kursId: kurs.id,
              darsRaqam,
              nomi: `${darsRaqam}-dars nazariya qo'llanmasi`,
              faylUrl: yuklanganPdf.faylUrl,
              betlarSoni: yuklanganPdf.betlarSoni,
              minOqishSoniya: 120,
              majburiy: true,
              holat: 'faol',
              tartib: darsRaqam,
            },
          })
        }
        console.log(`✅ Qo'llanma PDF saqlandi (${yuklanganPdf.betlarSoni} bet)`)
      }
    }
  }

  // 3) Savollar banki -> KursSavolBank + KursMavzuTest (20 ta tasodifiy)
  if (bankNatija) {
    await prisma.kursSavolBank.deleteMany({ where: { kursId: kurs.id, darsRaqam } })
    const res = await prisma.kursSavolBank.createMany({
      data: bankNatija.savollar.map((s) => ({
        kursId: kurs.id,
        darsRaqam,
        matn: s.matn,
        rasmUrl: s.rasmUrl || null,
        variantlar: s.variantlar,
        togriId: s.togriId,
        izoh: s.izoh || null,
        qiyinlik: 'orta',
        faol: true,
      })),
    })

    const mavjudTest = await prisma.kursMavzuTest.findFirst({
      where: {
        kursId: kurs.id,
        OR: [{ tartib: darsRaqam }, { nomi: { startsWith: `${darsRaqam}-dars` } }],
      },
    })
    const testNomi = `${darsRaqam}-dars testi`
    if (mavjudTest) {
      await prisma.kursMavzuTest.update({
        where: { id: mavjudTest.id },
        data: { savolBankDanSoni: Math.min(20, res.count), holat: 'faol', tartib: darsRaqam },
      })
    } else {
      await prisma.kursMavzuTest.create({
        data: {
          kursId: kurs.id,
          slug: `${slugYasa(kurs.slug)}-${darsRaqam}-dars-${Date.now().toString(36)}`,
          nomi: testNomi,
          mavzuNomi: papkaNomi,
          savollar: [],
          savollarSoni: 0,
          savolBankDanSoni: Math.min(20, res.count),
          holat: 'faol',
          tartib: darsRaqam,
        },
      })
    }
    console.log(`✅ Savollar bankiga ${res.count} ta savol yozildi (har urinishda 20 tasi tushadi).`)
  }

  // 4) Masala toplam + 30 savol + metodika + vaqt kodlari
  if (isMasala && masalaNatija) {
    let toplam = await prisma.kursMasalaToplam.findFirst({
      where: { kursId: kurs.id, darsRaqam },
    })

    let pdfData = {}
    if (fayllar.pdfPath && (!toplam?.pdfUrl || opts.forcePdf)) {
      console.log('⬆ Masala to‘plami PDF Vercel Blob ga yuklanmoqda...')
      const mPdf = await pdfBlobGaYuklash(fayllar.pdfPath, kurs.id, darsRaqam, 'masala')
      pdfData = { pdfUrl: mPdf.faylUrl, pdfBetlar: mPdf.betlarSoni }
    }

    if (toplam) {
      toplam = await prisma.kursMasalaToplam.update({
        where: { id: toplam.id },
        data: {
          ...pdfData,
          alohidaDars: true,
          masalaSoni: masalaNatija.normMasalalar.length,
          usulVaqtKodlari: masalaNatija.normUsullar,
          uslubYoriqnomasi: masalaNatija.uslubYoriqnomasi || toplam.uslubYoriqnomasi,
          holat: 'faol',
        },
      })
    } else {
      toplam = await prisma.kursMasalaToplam.create({
        data: {
          kursId: kurs.id,
          darsRaqam,
          alohidaDars: true,
          nomi: `${darsRaqam}+ Masala darsi`,
          ...pdfData,
          masalaSoni: masalaNatija.normMasalalar.length,
          usulVaqtKodlari: masalaNatija.normUsullar,
          uslubYoriqnomasi: masalaNatija.uslubYoriqnomasi || null,
          holat: 'faol',
          tartib: darsRaqam * 10 + 5,
        },
      })
    }

    for (const s of masalaNatija.normMasalalar) {
      await prisma.kursMasalaSavol.upsert({
        where: { toplamId_raqam: { toplamId: toplam.id, raqam: s.raqam } },
        update: {
          shartMatn: s.shartMatn,
          togriKalit: s.togriKalit,
          muqobilKalitlar: s.muqobilKalitlar,
          asosiySon: s.asosiySon,
          birlik: s.birlik,
          ruxsatXatoFoiz: s.ruxsatXatoFoiz,
          usulRaqami: s.usulRaqami,
          namunaMasalasi: s.namunaMasalasi,
          daftarYechimMatn: s.daftarYechimMatn,
          daftarYechimRasmUrl: s.daftarYechimRasmUrl,
        },
        create: {
          toplamId: toplam.id,
          ...s,
        },
      })
    }
    console.log(`✅ Masala to‘plami (${toplam.nomi}) + ${masalaNatija.normMasalalar.length} ta masala + metodika bazaga saqlandi!`)
  }
}

main()
  .catch((e) => {
    console.error('Xato:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())

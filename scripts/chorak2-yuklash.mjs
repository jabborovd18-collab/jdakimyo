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
import crypto from 'node:crypto'
import https from 'node:https'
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
    videoOverride: '',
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
    else if (a === '--video' && argv[i + 1]) {
      opts.videoOverride = String(argv[i + 1]).trim()
      i += 1
    } else if (a === '--dars' && argv[i + 1]) {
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
  return /<\/?(sub|sup|b|i|strong|em|br|p|div|span)\b[^>]*>/i.test(String(s || ''))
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
        const latexSizan = m.replace(/\$[^$]*\$/g, 'x')
        if (/\([^)]{22,}\)/.test(latexSizan) || m.includes('!')) {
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
      asosiySon: parsed.son != null && Number.isFinite(parsed.son) ? parsed.son : null,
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

/**
 * MP4 fayl ichidagi `moov -> mvhd` atomidan aniq davomiylikni (soniyada) qo'shimcha kutubxonasiz ajratadi.
 */
function mp4DavomiyliginiOl(filePath) {
  let fd = null
  try {
    const stat = fs.statSync(filePath)
    fd = fs.openSync(filePath, 'r')
    const head = Buffer.alloc(16)
    let offset = 0
    while (offset + 8 <= stat.size) {
      fs.readSync(fd, head, 0, 8, offset)
      let size = head.readUInt32BE(0)
      const type = head.toString('ascii', 4, 8)
      let headerSize = 8
      if (size === 1 && offset + 16 <= stat.size) {
        fs.readSync(fd, head, 8, 8, offset + 8)
        size = Number(head.readBigUInt64BE(8))
        headerSize = 16
      } else if (size === 0) {
        size = stat.size - offset
      }
      if (!Number.isFinite(size) || size < 8) break
      if (type === 'moov') {
        const moovLen = Math.min(size - headerSize, 16 * 1024 * 1024)
        const buf = Buffer.alloc(moovLen)
        fs.readSync(fd, buf, 0, moovLen, offset + headerSize)
        const idx = buf.indexOf('mvhd')
        if (idx >= 4) {
          const mvhdStart = idx + 4
          if (mvhdStart + 20 <= buf.length) {
            const version = buf.readUInt8(mvhdStart)
            if (version === 1 && mvhdStart + 32 <= buf.length) {
              const timescale = buf.readUInt32BE(mvhdStart + 20)
              const duration = Number(buf.readBigUInt64BE(mvhdStart + 24))
              if (timescale > 0 && duration > 0) return Math.round(duration / timescale)
            } else {
              const timescale = buf.readUInt32BE(mvhdStart + 12)
              const duration = buf.readUInt32BE(mvhdStart + 16)
              if (timescale > 0 && duration > 0) return Math.round(duration / timescale)
            }
          }
        }
        break
      }
      offset += size
    }
  } catch {
    // Agar MP4 nostandart bo'lsa null qaytaradi
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd)
      } catch {}
    }
  }
  return null
}

function streamPutHttps(urlStr, filePath, contentLength, contentType) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr)
    const req = https.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || 443,
        path: `${u.pathname}${u.search}`,
        method: 'PUT',
        timeout: 30 * 60 * 1000,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(contentLength),
        },
      },
      (res) => {
        let body = ''
        res.on('data', (chunk) => {
          body += chunk
        })
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve()
          } else {
            reject(new Error(`R2 PUT xatosi (${res.statusCode}): ${body.slice(0, 300)}`))
          }
        })
      },
    )
    req.on('timeout', () => {
      req.destroy(new Error('R2 PUT vaqti tugadi (30 daq)'))
    })
    req.on('error', reject)

    const stream = fs.createReadStream(filePath)
    let yuklandi = 0
    let oxirgiFoiz = 0
    stream.on('data', (chunk) => {
      yuklandi += chunk.length
      const foiz = Math.floor((yuklandi / Math.max(1, contentLength)) * 100)
      if (foiz >= oxirgiFoiz + 25 && foiz < 100) {
        oxirgiFoiz = foiz
        console.log(`  ... ${foiz}% (${(yuklandi / 1024 / 1024).toFixed(1)} MB)`)
      }
    })
    stream.on('error', (err) => {
      req.destroy(err)
      reject(err)
    })
    stream.pipe(req)
  })
}

function s3Enc(str) {
  return encodeURIComponent(String(str)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
}

function s3ImzoliSorov({ method, konfig, kalit, queryPairs = [], headers = {}, body = Buffer.alloc(0), timeoutMs = 120000 }) {
  return new Promise((resolve, reject) => {
    const now = new Date()
    const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
    const dateStamp = iso.slice(0, 8)
    const region = konfig.region || 'auto'
    const scope = `${dateStamp}/${region}/s3/aws4_request`
    const payloadBuf = Buffer.isBuffer(body) ? body : Buffer.from(body || '')
    const payloadHash = crypto.createHash('sha256').update(payloadBuf).digest('hex')

    const parts = [konfig.bucket, ...String(kalit).replace(/^\/+/, '').split('/').filter(Boolean)]
    const canonicalUri = '/' + parts.map(s3Enc).join('/')

    const sortedQuery = [...queryPairs].sort((a, b) => a[0].localeCompare(b[0]))
    const canonicalQuery = sortedQuery.map(([k, v]) => `${s3Enc(k)}=${s3Enc(v)}`).join('&')

    const hdrMap = {
      host: konfig.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': iso,
      'content-length': String(payloadBuf.length),
    }
    for (const [k, v] of Object.entries(headers)) {
      if (v != null) hdrMap[k.toLowerCase()] = String(v).trim()
    }
    const hdrKeys = Object.keys(hdrMap).sort()
    const canonicalHeaders = hdrKeys.map((k) => `${k}:${hdrMap[k]}\n`).join('')
    const signedHeaders = hdrKeys.join(';')

    const canonicalReq = [method.toUpperCase(), canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n')
    const stringToSign = ['AWS4-HMAC-SHA256', iso, scope, crypto.createHash('sha256').update(canonicalReq).digest('hex')].join('\n')

    const hmac = (k, m) => crypto.createHmac('sha256', k).update(m).digest()
    const kDate = hmac(`AWS4${konfig.secretAccessKey}`, dateStamp)
    const kRegion = hmac(kDate, region)
    const kService = hmac(kRegion, 's3')
    const kSigning = hmac(kService, 'aws4_request')
    const sig = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')

    const auth = `AWS4-HMAC-SHA256 Credential=${konfig.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${sig}`
    const reqHeaders = { ...hdrMap, Authorization: auth }
    const reqPath = canonicalQuery ? `${canonicalUri}?${canonicalQuery}` : canonicalUri

    const req = https.request(
      {
        protocol: 'https:',
        hostname: konfig.host,
        port: 443,
        path: reqPath,
        method: method.toUpperCase(),
        timeout: timeoutMs,
        headers: reqHeaders,
      },
      (res) => {
        const chunks = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, headers: res.headers, body: text })
          } else {
            reject(new Error(`R2 ${method} ${res.statusCode}: ${text.slice(0, 300)}`))
          }
        })
      },
    )
    req.on('timeout', () => req.destroy(new Error(`R2 ${method} vaqti tugadi`)))
    req.on('error', reject)
    if (payloadBuf.length > 0) req.write(payloadBuf)
    req.end()
  })
}

async function r2MultipartYuklash(videoPath, r2Kalit, statSize, konfig) {
  const CHUNK_SIZE = 16 * 1024 * 1024 // 16 MB bo'lak — katta fayllarda SSL uzilishidan himoya
  const totalParts = Math.ceil(statSize / CHUNK_SIZE)
  const initRes = await s3ImzoliSorov({
    method: 'POST',
    konfig,
    kalit: r2Kalit,
    queryPairs: [['uploads', '']],
    headers: { 'content-type': 'video/mp4' },
  })
  const m = initRes.body.match(/<UploadId>([^<]+)<\/UploadId>/)
  if (!m) throw new Error('R2 Multipart UploadId olinmadi')
  const uploadId = m[1]

  const fd = fs.openSync(videoPath, 'r')
  const completedParts = []
  try {
    for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
      const offset = (partNumber - 1) * CHUNK_SIZE
      const len = Math.min(CHUNK_SIZE, statSize - offset)
      const buf = Buffer.allocUnsafe(len)
      let readTotal = 0
      while (readTotal < len) {
        const n = fs.readSync(fd, buf, readTotal, len - readTotal, offset + readTotal)
        if (n <= 0) break
        readTotal += n
      }
      const chunkBuf = readTotal === len ? buf : buf.subarray(0, readTotal)

      let etag = null
      for (let tryIdx = 0; tryIdx < 5; tryIdx++) {
        try {
          const putRes = await s3ImzoliSorov({
            method: 'PUT',
            konfig,
            kalit: r2Kalit,
            queryPairs: [
              ['partNumber', String(partNumber)],
              ['uploadId', uploadId],
            ],
            body: chunkBuf,
            timeoutMs: 5 * 60 * 1000,
          })
          etag = String(putRes.headers.etag || '').replace(/"/g, '')
          break
        } catch (e) {
          if (tryIdx === 4) throw e
          console.warn(`  ⚠ Qism ${partNumber}/${totalParts} qayta urinilmoqda (${tryIdx + 1}/4): ${e.message}`)
          await new Promise((r) => setTimeout(r, 3000 * (tryIdx + 1)))
        }
      }
      completedParts.push({ partNumber, etag })
      if (partNumber === 1 || partNumber % 5 === 0 || partNumber === totalParts) {
        const foiz = Math.round((partNumber / totalParts) * 100)
        console.log(`  ... Multipart ${partNumber}/${totalParts} (${foiz}% · ${Math.round((offset + len) / 1024 / 1024)} MB)`)
      }
    }

    const xmlParts = completedParts
      .map((p) => `<Part><PartNumber>${p.partNumber}</PartNumber><ETag>"${p.etag}"</ETag></Part>`)
      .join('')
    await s3ImzoliSorov({
      method: 'POST',
      konfig,
      kalit: r2Kalit,
      queryPairs: [['uploadId', uploadId]],
      headers: { 'content-type': 'application/xml' },
      body: `<CompleteMultipartUpload>${xmlParts}</CompleteMultipartUpload>`,
    })
  } catch (err) {
    await s3ImzoliSorov({
      method: 'DELETE',
      konfig,
      kalit: r2Kalit,
      queryPairs: [['uploadId', uploadId]],
    }).catch(() => {})
    throw err
  } finally {
    fs.closeSync(fd)
  }
}

async function r2GaYuklash(videoPath, kursSlug, darsRaqam, bolim) {
  const konfig = r2KonfigOl()
  if (!konfig.tayyor) throw new Error('R2 kalitlari (.env) sozlanmagan.')

  const stat = fs.statSync(videoPath)
  const r2Kalit = r2KalitYasa({
    kursSlug,
    darsRaqam,
    turRaqami: bolim === 'dars' ? 0 : bolim === 'usul_maxsus' ? 2 : 1,
    faylNomi: path.basename(videoPath),
  })
  if (stat.size >= 80 * 1024 * 1024) {
    console.log(`  📦 Katta fayl (${(stat.size / 1024 / 1024).toFixed(1)} MB) — 16 MB bo'lakli Multipart yuklash...`)
    await r2MultipartYuklash(videoPath, r2Kalit, stat.size, konfig)
    return { r2Kalit, hajmBayt: stat.size }
  }
  for (let i = 0; i < 3; i += 1) {
    try {
      const putUrl = r2ImzolanganHavola({
        method: 'PUT',
        kalit: r2Kalit,
        muddatSoniya: 3600,
        konfig,
      })
      await streamPutHttps(putUrl, videoPath, stat.size, 'video/mp4')
      return { r2Kalit, hajmBayt: stat.size }
    } catch (e) {
      if (i === 2) throw e
      console.warn(`R2 yuklashda tarmoq uzilishi, qayta urinilmoqda (${i + 1}/2): ${e.message}`)
      await new Promise((r) => setTimeout(r, 3000 * (i + 1)))
    }
  }
}

async function pdfBlobGaYuklash(pdfPath, kursId, darsRaqam, tag) {
  const baytlar = fs.readFileSync(pdfPath)
  let betlarSoni = 1
  try {
    const doc = await PDFDocument.load(baytlar, { ignoreEncryption: true })
    betlarSoni = Math.max(1, doc.getPageCount())
  } catch {}
  for (let i = 0; i < 3; i += 1) {
    try {
      const blob = await put(`ilova-kurs/qollanmalar/${kursId}_d${darsRaqam}_${tag}_${Date.now()}.pdf`, baytlar, {
        access: 'public',
        addRandomSuffix: true,
        contentType: 'application/pdf',
      })
      return { faylUrl: blob.url, betlarSoni }
    } catch (e) {
      if (i === 2) throw e
      console.warn(`Blob yuklashda qayta urinish (${i + 1}/2): ${e.message}`)
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
    }
  }
}

function dbXatoQaytaUrinishmi(e) {
  const kod = String(e?.code || '')
  const msg = String(e?.message || '')
  return (
    kod === 'P1001' ||
    kod === 'P1017' ||
    /Can't reach database server|Server has closed the connection|Connection terminated|ECONNRESET|ETIMEDOUT/i.test(msg)
  )
}

async function dbRun(fn, label = 'DB so‘rovi') {
  for (let i = 0; i < 5; i += 1) {
    try {
      return await fn()
    } catch (e) {
      if (i === 4 || !dbXatoQaytaUrinishmi(e)) throw e
      console.warn(`Neon DB qayta ulanmoqda [${label}] (${i + 1}/4)...`)
      try {
        await prisma.$disconnect()
      } catch {}
      await new Promise((r) => setTimeout(r, 2500 * (i + 1)))
      try {
        await prisma.$connect()
      } catch {}
    }
  }
}

async function dbUlan() {
  return dbRun(() => prisma.$queryRaw`SELECT 1`, 'ulanish')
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
  const isMaxsus = isMasala && /maxsus/i.test(papkaNomi)
  if (!darsRaqam) {
    console.error('Xato: Dars raqamini aniqlab bo‘lmadi (--dars N bering).')
    process.exit(1)
  }

  const fayllar = papkadanFayllarniTop(opts.papka, isMasala)
  if (opts.videoOverride) {
    if (!fs.existsSync(opts.videoOverride)) {
      console.error('Xato: --video fayli topilmadi ->', opts.videoOverride)
      process.exit(1)
    }
    fayllar.videoPath = opts.videoOverride
  }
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

  await dbUlan()
  const kurs = await dbRun(() => prisma.kurs.findUnique({ where: { slug: opts.kursSlug } }), 'kurs topish')
  if (!kurs) throw new Error(`Kurs topilmadi: ${opts.kursSlug}`)

  // 1) Video -> R2 + KursVideo
  if (fayllar.videoPath) {
    const bolim = isMasala ? 'usul' : 'dars'
    const turRaqami = bolim === 'dars' ? 0 : isMaxsus ? 2 : 1
    const hajmBayt = fs.statSync(fayllar.videoPath).size
    const davomiylikSoniya = mp4DavomiyliginiOl(fayllar.videoPath)
    const mavjudVid = await dbRun(
      () =>
        prisma.kursVideo.findFirst({
          where: {
            kursId: kurs.id,
            darsRaqam,
            bolim,
            ...(isMasala ? { turRaqami } : {}),
          },
          orderBy: { createdAt: 'asc' },
        }),
      'video topish',
    )

    if (mavjudVid && Number(mavjudVid.hajmBayt) === Number(hajmBayt) && !opts.forceVideo) {
      if (davomiylikSoniya && (!mavjudVid.davomiylikSoniya || mavjudVid.davomiylikSoniya !== davomiylikSoniya)) {
        await dbRun(
          () => prisma.kursVideo.update({ where: { id: mavjudVid.id }, data: { davomiylikSoniya } }),
          'video davomiylik yangilash',
        )
      }
      console.log(`⏭ Video avvaldan yuklangan (${mavjudVid.r2Kalit}), qayta yuklanmadi.`)
    } else {
      console.log('⬆ Video Cloudflare R2 ga yuklanmoqda...')
      const yuk = await r2GaYuklash(fayllar.videoPath, kurs.slug, darsRaqam, isMaxsus ? 'usul_maxsus' : bolim)
      const videoNomi = isMasala
        ? isMaxsus
          ? `${darsRaqam}+ Maxsus masala darsi (umumiy video)`
          : `${darsRaqam}+ Masala darsi (umumiy video)`
        : `${darsRaqam}-dars nazariya videosi`
      await dbRun(
        () =>
          mavjudVid
            ? prisma.kursVideo.update({
                where: { id: mavjudVid.id },
                data: {
                  r2Kalit: yuk.r2Kalit,
                  hajmBayt: yuk.hajmBayt,
                  ...(davomiylikSoniya ? { davomiylikSoniya } : {}),
                  nomi: videoNomi,
                  holat: 'faol',
                  turRaqami,
                },
              })
            : prisma.kursVideo.create({
                data: {
                  kursId: kurs.id,
                  darsRaqam,
                  turRaqami,
                  bolim,
                  nomi: videoNomi,
                  manbaTuri: 'r2',
                  r2Kalit: yuk.r2Kalit,
                  hajmBayt: yuk.hajmBayt,
                  ...(davomiylikSoniya ? { davomiylikSoniya } : {}),
                  holat: 'faol',
                  tartib: darsRaqam,
                },
              }),
        'video saqlash',
      )
      console.log(`✅ Video saqlandi: ${yuk.r2Kalit}`)
    }
  }

  // 2) PDF -> Vercel Blob + KursQollanma / Masala pdfUrl
  let yuklanganPdf = null
  if (fayllar.pdfPath) {
    if (!isMasala) {
      const mavjudQ = await dbRun(
        () =>
          prisma.kursQollanma.findFirst({
            where: { kursId: kurs.id, darsRaqam },
          }),
        'qollanma topish',
      )
      if (mavjudQ && !opts.forcePdf) {
        console.log(`⏭ Qo'llanma PDF avvaldan bor (${mavjudQ.nomi}), --force-pdf bilan yangilanadi.`)
      } else {
        console.log("⬆ Nazariya PDF Vercel Blob ga yuklanmoqda...")
        yuklanganPdf = await pdfBlobGaYuklash(fayllar.pdfPath, kurs.id, darsRaqam, 'nazariya')
        await dbRun(
          () =>
            mavjudQ
              ? prisma.kursQollanma.update({
                  where: { id: mavjudQ.id },
                  data: { faylUrl: yuklanganPdf.faylUrl, betlarSoni: yuklanganPdf.betlarSoni, holat: 'faol' },
                })
              : prisma.kursQollanma.create({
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
                }),
          'qollanma saqlash',
        )
        console.log(`✅ Qo'llanma PDF saqlandi (${yuklanganPdf.betlarSoni} bet)`)
      }
    }
  }

  // 3) Savollar banki -> KursSavolBank + KursMavzuTest (20 ta tasodifiy)
  if (bankNatija) {
    const bankSoni = await dbRun(async () => {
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
      return res.count
    }, 'savollar banki')
    console.log(`✅ Savollar bankiga ${bankSoni} ta savol yozildi (har urinishda 20 tasi tushadi).`)
  }

  // 4) Masala toplam + 30 savol + metodika + vaqt kodlari
  if (isMasala && masalaNatija) {
    const mavjudToplamlar = await dbRun(
      () =>
        prisma.kursMasalaToplam.findMany({
          where: { kursId: kurs.id, darsRaqam },
          orderBy: { tartib: 'asc' },
        }),
      'masala toplam topish',
    )
    let toplam =
      mavjudToplamlar.find((m) => /maxsus/i.test(m.nomi) === isMaxsus) || null

    let pdfData = {}
    if (fayllar.pdfPath && (!toplam?.pdfUrl || opts.forcePdf)) {
      console.log('⬆ Masala to‘plami PDF Vercel Blob ga yuklanmoqda...')
      const mPdf = await pdfBlobGaYuklash(fayllar.pdfPath, kurs.id, darsRaqam, isMaxsus ? 'masala_maxsus' : 'masala')
      pdfData = { pdfUrl: mPdf.faylUrl, pdfBetlar: mPdf.betlarSoni }
    }

    toplam = await dbRun(
      () =>
        toplam
          ? prisma.kursMasalaToplam.update({
              where: { id: toplam.id },
              data: {
                ...pdfData,
                alohidaDars: true,
                majburiy: !isMaxsus,
                masalaSoni: masalaNatija.normMasalalar.length,
                usulVaqtKodlari: masalaNatija.normUsullar,
                uslubYoriqnomasi: masalaNatija.uslubYoriqnomasi || toplam.uslubYoriqnomasi,
                holat: 'faol',
                tartib: darsRaqam * 10 + (isMaxsus ? 8 : 5),
              },
            })
          : prisma.kursMasalaToplam.create({
              data: {
                kursId: kurs.id,
                darsRaqam,
                alohidaDars: true,
                majburiy: !isMaxsus,
                nomi: isMaxsus ? `${darsRaqam}+ Maxsus masala darsi` : `${darsRaqam}+ Masala darsi`,
                ...pdfData,
                masalaSoni: masalaNatija.normMasalalar.length,
                usulVaqtKodlari: masalaNatija.normUsullar,
                uslubYoriqnomasi: masalaNatija.uslubYoriqnomasi || null,
                holat: 'faol',
                tartib: darsRaqam * 10 + (isMaxsus ? 8 : 5),
              },
            }),
      'masala toplam saqlash',
    )

    for (const s of masalaNatija.normMasalalar) {
      await dbRun(
        () =>
          prisma.kursMasalaSavol.upsert({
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
          }),
        `${s.raqam}-masala`,
      )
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

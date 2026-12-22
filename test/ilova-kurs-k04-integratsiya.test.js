import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { qrMatniniTahlilQil } from '../lib/qr-skaner.js'
import { ilovaAsosiyManzil, ilovaQobiqYolimi, ilovaYoldanBolimOl } from '../lib/ilova-marshrut.js'
import { xabarManzili } from '../lib/ilova-kreativ-eslatma.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

test('K04: qrMatniniTahlilQil yangi /ilova/qr va eski /ilova/kurs/qr havolalarini ikkalasini ham qabul qiladi', () => {
  const token = 'abcdef1234567890abcd'

  const yangiRel = qrMatniniTahlilQil(`/ilova/qr/${token}`)
  assert.equal(yangiRel.ok, true)
  assert.equal(yangiRel.tur, 'ilova-qr')
  assert.equal(yangiRel.token, token)
  assert.equal(yangiRel.manzil, `/ilova/qr/${token}`)

  const eskiRel = qrMatniniTahlilQil(`/ilova/kurs/qr/${token}`)
  assert.equal(eskiRel.ok, true)
  assert.equal(eskiRel.tur, 'ilova-qr')
  assert.equal(eskiRel.token, token)
  assert.equal(eskiRel.manzil, `/ilova/qr/${token}`)

  const yangiFull = qrMatniniTahlilQil(`https://www.jdakimyo.uz/ilova/qr/${token}`)
  assert.equal(yangiFull.ok, true)
  assert.equal(yangiFull.manzil, `/ilova/qr/${token}`)

  const eskiFull = qrMatniniTahlilQil(`https://jdakimyo.uz/ilova/kurs/qr/${token}/`)
  assert.equal(eskiFull.ok, true)
  assert.equal(eskiFull.manzil, `/ilova/qr/${token}`)

  // Tashqi domen va juda qisqa token rad etiladi
  assert.equal(qrMatniniTahlilQil(`https://evil.uz/ilova/qr/${token}`).ok, false)
  assert.equal(qrMatniniTahlilQil('/ilova/qr/qisqa').ok, false)

  // /ilova/qr/[token] qobiqqa yutib yuborilmaydi va asosiy qaytish manzilini to‘g‘ri aniqlaydi
  assert.equal(ilovaQobiqYolimi(`/ilova/qr/${token}`), false)
  assert.equal(ilovaAsosiyManzil(`/ilova/qr/${token}`), '/ilova')
  assert.equal(ilovaAsosiyManzil(`/ilova/kurs/qr/${token}`), '/ilova/kurs')
})

test('K04: QR, Telegram, duel, bildirishnoma va sayt tugmalari yangi /ilova manzillariga ulangan', () => {
  const qrYangiPage = fs.readFileSync(path.join(ROOT, 'app/ilova/qr/[token]/page.js'), 'utf8')
  const qrEskiPage = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/qr/[token]/page.js'), 'utf8')
  const qrSkanerModal = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaQrSkanerModal.jsx'), 'utf8')
  const authEkran = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaAuthEkrani.jsx'), 'utf8')
  const duelEkran = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaDuelJangEkrani.jsx'), 'utf8')
  const tgSahifa = fs.readFileSync(path.join(ROOT, 'app/profil/telegram/page.js'), 'utf8')
  const tgWebhook = fs.readFileSync(path.join(ROOT, 'app/api/telegram/webhook/route.js'), 'utf8')
  const kursAuth = fs.readFileSync(path.join(ROOT, 'lib/ilova-kurs-auth.js'), 'utf8')
  const boshSahifa = fs.readFileSync(path.join(ROOT, 'app/page.js'), 'utf8')

  assert.match(qrYangiPage, /export \{ default \} from '\.\.\/\.\.\/kurs\/qr\/\[token\]\/page'/)
  assert.match(qrEskiPage, /ilovaAsosiyManzil\(pathname\)/)
  assert.match(qrSkanerModal, /\\\/ilova\(\?:\\\/kurs\)\?\\\/qr\\\//)
  assert.match(authEkran, /\$\{window\.location\.origin\}\/ilova\/qr\/\$\{data\.token\}/)
  assert.match(duelEkran, /\/ilova\/duel\?duel=\$\{duel\.kod\}/)
  assert.match(tgSahifa, /href="\/ilova\/profil"/)
  assert.doesNotMatch(tgWebhook, /\/ilova\/profil\?tg=profil/)
  assert.doesNotMatch(kursAuth, /\/ilova\?tg=kirish/)
  assert.match(tgWebhook, /Endi JDA Kimyo ilovasiga qayting\./)
  assert.match(kursAuth, /Endi JDA Kimyo ilovasiga qayting/)
  assert.match(boshSahifa, /href="\/ilova"/)

  // Bildirishnoma manzillari
  assert.equal(xabarManzili('test_elon').havola, '/ilova/testlar')
  assert.equal(xabarManzili('top5_xavf').havola, '/ilova/reyting')
  assert.equal(xabarManzili('duel_chaqiruv').havola, '/ilova/duel')
  assert.equal(xabarManzili('boshqa').havola, '/ilova')

  // Yangi Telegram va duel havolalari kirishdan keyin maqsadni saqlaydi
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/profil', '?tg=profil'), { bolim: 'profil', duelKod: '', eskiKursmi: false })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/duel', '?duel=ABCD12'), { bolim: 'duel', duelKod: 'ABCD12', eskiKursmi: false })
})

test('K04 audit tuzatishlari: push/sinov/admin havolalari, robots, Arena Back/Forward tarix va bosh sahifa QR', async () => {
  const pushRoute = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/push/route.js'), 'utf8')
  const sinovRoute = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/sinov/route.js'), 'utf8')
  const adminRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/ilova-kurs/route.js'), 'utf8')
  const adminHeader = fs.readFileSync(path.join(ROOT, 'app/admin/ilova-kurs/IlovaKursBoshqaruvi.jsx'), 'utf8')
  const adminAzolar = fs.readFileSync(path.join(ROOT, 'app/admin/ilova-kurs/AzolarMarkazi.jsx'), 'utf8')
  const robotsKod = fs.readFileSync(path.join(ROOT, 'app/robots.js'), 'utf8')
  const arenaKod = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaArena.jsx'), 'utf8')
  const holatHook = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/useIlovaKursHolat.js'), 'utf8')

  assert.match(pushRoute, /havola:\s*'\/ilova\/profil'/)
  assert.doesNotMatch(pushRoute, /havola:\s*'\/ilova\/kurs/)
  assert.match(sinovRoute, /url:\s*'https:\/\/www\.jdakimyo\.uz\/ilova'/)
  assert.match(adminRoute, /havola:\s*'\/ilova'/)
  assert.match(adminRoute, /url:\s*'https:\/\/www\.jdakimyo\.uz\/ilova'/)
  assert.match(adminHeader, /href="\/ilova"/)
  assert.match(adminAzolar, /const link = 'https:\/\/www\.jdakimyo\.uz\/ilova'/)
  assert.match(robotsKod, /'\/ilova',/)

  // Arena Back va Forward tarix sinxronizatsiyasi
  assert.match(arenaKod, /onOyinOchiq\?\.\(tur !== null\)/)
  assert.doesNotMatch(arenaKod, /window\.history\.pushState/)
  assert.match(holatHook, /\(arenaOyinOchiq \? 1 : 0\)/)
  assert.match(holatHook, /tarixHolatiQosh\(\{ jdaQavat: 0 \}\)/)
  assert.match(holatHook, /const \{ bolim: urlBolim, duelKod: urlDuelKod \} = ilovaYoldanBolimOl\(/)

  // Bosh sahifa desktop QR SVG haqiqatda https://www.jdakimyo.uz/ilova ni kodlaydi
  const { default: jsQR } = await import('jsqr')
  const svg = fs.readFileSync(path.join(ROOT, 'public/ilova/kurs/ornatish-qr.svg'), 'utf8')
  const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/)
  const m = svg.match(/stroke="#000000" d="([^"]+)"/)
  assert.ok(vb && m, 'ornatish-qr.svg vektor QR path bo‘lishi kerak')
  const size = Number(vb[1])
  const grid = Array.from({ length: size }, () => Array(size).fill(0))
  let x = 0
  let y = 0
  let cmd = ''
  const tokens = m[1].match(/[MmHh]|-?\d+(?:\.\d+)?/g) || []
  for (let i = 0; i < tokens.length; ) {
    if (/^[MmHh]$/.test(tokens[i])) {
      cmd = tokens[i++]
      continue
    }
    if (cmd === 'M') {
      x = parseFloat(tokens[i++])
      y = Math.floor(parseFloat(tokens[i++]))
    } else if (cmd === 'm') {
      x += parseFloat(tokens[i++])
      y += parseFloat(tokens[i++])
    } else if (cmd === 'h') {
      const len = parseFloat(tokens[i++])
      for (let dx = 0; dx < len; dx += 1) grid[Math.floor(y)][Math.floor(x + dx)] = 1
      x += len
    }
  }
  const scale = 6
  const W = size * scale
  const rgba = new Uint8ClampedArray(W * W * 4)
  for (let gy = 0; gy < size; gy += 1) {
    for (let gx = 0; gx < size; gx += 1) {
      const v = grid[gy][gx] ? 0 : 255
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const idx = ((gy * scale + sy) * W + (gx * scale + sx)) * 4
          rgba[idx] = rgba[idx + 1] = rgba[idx + 2] = v
          rgba[idx + 3] = 255
        }
      }
    }
  }
  const decoded = jsQR(rgba, W, W)
  assert.equal(decoded?.data, 'https://www.jdakimyo.uz/ilova')
})

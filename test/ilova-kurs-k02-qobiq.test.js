import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ilovaAsosiyManzil,
  ilovaKirishYoliYasa,
  ilovaQobiqYolimi,
  ilovaYoliniNormalla,
} from '../lib/ilova-marshrut.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

test('K02: ilovaYoliniNormalla va ilovaQobiqYolimi faqat /ilova va /ilova/kurs ni qabul qiladi', () => {
  assert.equal(ilovaYoliniNormalla('/ilova/'), '/ilova')
  assert.equal(ilovaYoliniNormalla('/ilova/kurs/?tab=testlar#top'), '/ilova/kurs')
  assert.equal(ilovaYoliniNormalla(''), '')

  assert.equal(ilovaQobiqYolimi('/ilova'), true)
  assert.equal(ilovaQobiqYolimi('/ilova/'), true)
  assert.equal(ilovaQobiqYolimi('/ilova/kurs'), true)
  assert.equal(ilovaQobiqYolimi('/ilova/kurs/'), true)

  // QR sahifa va noma’lum yo‘llar qobiqqa yutib yuborilmasligi shart
  assert.equal(ilovaQobiqYolimi('/ilova/kurs/qr/tok123'), false)
  assert.equal(ilovaQobiqYolimi('/ilova/qr/tok123'), false)
  assert.equal(ilovaQobiqYolimi('/ilova/nomalum-bolim'), false)
  assert.equal(ilovaQobiqYolimi('/'), false)
  assert.equal(ilovaQobiqYolimi('/admin'), false)
})

test('K02: ilovaAsosiyManzil va ilovaKirishYoliYasa eski hamda yangi manzilni saqlaydi', () => {
  assert.equal(ilovaAsosiyManzil('/ilova'), '/ilova')
  assert.equal(ilovaAsosiyManzil('/ilova/'), '/ilova')
  assert.equal(ilovaAsosiyManzil('/ilova/kurs'), '/ilova/kurs')
  assert.equal(ilovaAsosiyManzil('/ilova/kurs/qr/abc'), '/ilova/kurs')

  assert.equal(
    ilovaKirishYoliYasa('/ilova', '?tab=profil&tg=profil&duel=ABCD12&xavfli=https://evil.uz'),
    '/ilova?tab=profil&tg=profil&duel=ABCD12',
  )
  assert.equal(
    ilovaKirishYoliYasa('/ilova/kurs', '?duel=ZX99&tab=duel'),
    '/ilova/kurs?tab=duel&duel=ZX99',
  )
  assert.equal(
    ilovaKirishYoliYasa('/ilova', '?tab=../../admin&tg=<script>'),
    '/ilova',
  )
})

test('K02: /ilova umumiy layouti yagona qobiqni ushlaydi, /ilova/kurs da 301/308 va takroriy style yo‘q', () => {
  const otaLayout = fs.readFileSync(path.join(ROOT, 'app/ilova/layout.js'), 'utf8')
  const eskiLayout = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/layout.js'), 'utf8')
  const yangiPage = fs.readFileSync(path.join(ROOT, 'app/ilova/page.js'), 'utf8')
  const eskiPage = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/page.js'), 'utf8')
  const qobiq = fs.readFileSync(path.join(ROOT, 'app/ilova/IlovaUmumiyQobiq.jsx'), 'utf8')

  // K02 da manifest hali K05 gacha eski manzilda saqlanadi
  assert.match(otaLayout, /manifest:\s*['"]\/ilova\/kurs\/manifest\.webmanifest\?v=jda-safe1['"]/)
  assert.match(otaLayout, /<IlovaUmumiyQobiq>\{children\}<\/IlovaUmumiyQobiq>/)

  // Eski layoutda takroriy <style> yoki jda-ilova-qobiq bo‘lmasligi shart
  assert.equal(eskiLayout.includes('<style>'), false)
  assert.equal(eskiLayout.includes('jda-ilova-qobiq'), false)

  // 301/308 redirect yo‘q
  assert.equal(/redirect\s*\(/i.test(yangiPage), false)
  assert.equal(/redirect\s*\(/i.test(eskiPage), false)

  // Qobiq faqat ruxsatli yo‘llarda IlovaKursIlova ni ko‘rsatadi, QR va 404 da children qaytaradi
  assert.match(qobiq, /ilovaQobiqYolimi\(pathname\)/)
  assert.match(qobiq, /<IlovaKursIlova\s*\/>/)
  assert.match(qobiq, /return children/)
})

test('K02 audit: history.state saqlanadi, #ochish eski PWA scope bilan mos va logotip tabniTanla orqali ishlaydi', () => {
  const holatHook = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/useIlovaKursHolat.js'), 'utf8')
  const modallar = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaModallarQobiq.jsx'), 'utf8')
  const asosiy = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')

  // Next.js App Router ichki history.state bo‘sh {} bilan o‘chirib yuborilmasligi shart
  assert.equal(/window\.history\.replaceState\(\s*\{\s*\}/.test(holatHook), false)
  assert.equal(/window\.history\.pushState\(\s*\{\s*jdaQavat:/.test(holatHook), false)
  assert.match(holatHook, /tarixHolatiQosh\(\{\s*jdaQavat:/)

  // K05 gacha #ochish havolasi eski PWA scope (/ilova/kurs) bilan mos bo‘lishi shart
  assert.match(modallar, /function ornatilganIlovaYoli\(\)/)
  assert.match(modallar, /ornatilganIlovaYoli\(\)\s*\+\s*['"]#ochish['"]/)

  // Logotip bosilganda to‘g‘ridan-to‘g‘ri s.setTab('markaz') emas tabniTanla('markaz') ishlatiladi
  assert.match(asosiy, /setIchkiKursOchiq\(false\)\s*\r?\n\s*tabniTanla\('markaz'\)/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ILOVA_BOLIMLAR,
  ILOVA_BOLIM_YOLLARI,
  ilovaBolimManzili,
  ilovaKirishYoliYasa,
  ilovaOrnatilganManzilYasa,
  ilovaQobiqYolimi,
  ilovaYoldanBolimOl,
} from '../lib/ilova-marshrut.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

test('K03: barcha 5 ta bo‘lim marshruti (/testlar, /duel, /reyting, /profil, /audio) qobiqqa kiradi va 404/QR rad etiladi', () => {
  for (const bolim of ILOVA_BOLIMLAR) {
    const yol = ILOVA_BOLIM_YOLLARI[bolim]
    assert.equal(ilovaQobiqYolimi(yol), true, `${yol} qobiq yo‘li bo‘lishi kerak`)
    assert.equal(ilovaQobiqYolimi(`${yol}/`), true, `${yol}/ oxirgi slash bilan ham qabul qilinishi kerak`)
  }
  assert.equal(ilovaQobiqYolimi('/ilova/kurs'), true)
  assert.equal(ilovaQobiqYolimi('/ilova/kurs/qr/tok123456'), false)
  assert.equal(ilovaQobiqYolimi('/ilova/boshqa-bolim'), false)
})

test('K03: ilovaYoldanBolimOl yangi marshrutlar, eski ?tab= va ?duel= havolalarini to‘g‘ri ajratadi', () => {
  assert.deepEqual(ilovaYoldanBolimOl('/ilova', ''), { bolim: 'markaz', duelKod: '', eskiKursmi: false })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/testlar', ''), { bolim: 'testlar', duelKod: '', eskiKursmi: false })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/duel', ''), { bolim: 'duel', duelKod: '', eskiKursmi: false })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/reyting', ''), { bolim: 'reyting', duelKod: '', eskiKursmi: false })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/profil', '?tg=profil'), { bolim: 'profil', duelKod: '', eskiKursmi: false })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/audio', ''), { bolim: 'audio', duelKod: '', eskiKursmi: false })

  // Eski /ilova/kurs?tab=... va /ilova?tab=... mosligi
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/kurs', '?tab=testlar'), { bolim: 'testlar', duelKod: '', eskiKursmi: true })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/kurs', '?tab=audio'), { bolim: 'audio', duelKod: '', eskiKursmi: true })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova', '?tab=reyting'), { bolim: 'reyting', duelKod: '', eskiKursmi: false })

  // Duel kodi har ikki manzilda ustun turadi
  assert.deepEqual(ilovaYoldanBolimOl('/ilova', '?duel=ab12cd'), { bolim: 'duel', duelKod: 'AB12CD', eskiKursmi: false })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/kurs', '?duel=zx99'), { bolim: 'duel', duelKod: 'ZX99', eskiKursmi: true })
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/duel', '?duel=k7m9'), { bolim: 'duel', duelKod: 'K7M9', eskiKursmi: false })

  // Noma’lum tab qiymati xavfsiz markazga qaytadi
  assert.deepEqual(ilovaYoldanBolimOl('/ilova/kurs', '?tab=admin'), { bolim: 'markaz', duelKod: '', eskiKursmi: true })
})

test('K03: ilovaBolimManzili yangi manzilda toza /ilova/<bolim>, eski /ilova/kurs da ?tab= yig‘adi', () => {
  assert.equal(ilovaBolimManzili('markaz', { joriyPathname: '/ilova/testlar' }), '/ilova')
  assert.equal(ilovaBolimManzili('testlar', { joriyPathname: '/ilova' }), '/ilova/testlar')
  assert.equal(ilovaBolimManzili('duel', { joriyPathname: '/ilova/testlar' }), '/ilova/duel')
  assert.equal(ilovaBolimManzili('reyting', { joriyPathname: '/ilova/duel' }), '/ilova/reyting')
  assert.equal(ilovaBolimManzili('testlar', { joriyPathname: '/ilova/profil', search: '?tg=profil' }), '/ilova/testlar')
  assert.equal(ilovaBolimManzili('markaz', { joriyPathname: '/ilova/duel', search: '?duel=ABCD&tg=kirish' }), '/ilova')
  assert.equal(
    ilovaBolimManzili('profil', { joriyPathname: '/ilova/reyting', search: '?tg=profil', birMartalikniTozala: false }),
    '/ilova/profil?tg=profil',
  )
  assert.equal(ilovaBolimManzili('audio', { joriyPathname: '/ilova' }), '/ilova/audio')
  assert.equal(ilovaBolimManzili('testlar', { joriyPathname: '/ilova', search: '?tab=old' }), '/ilova/testlar')

  // Eski /ilova/kurs manzili saqlanadi
  assert.equal(ilovaBolimManzili('testlar', { joriyPathname: '/ilova/kurs' }), '/ilova/kurs?tab=testlar')
  assert.equal(ilovaBolimManzili('audio', { joriyPathname: '/ilova/kurs' }), '/ilova/kurs?tab=audio')
  assert.equal(ilovaBolimManzili('markaz', { joriyPathname: '/ilova/kurs', search: '?tab=testlar' }), '/ilova/kurs')

  // Tashqi brauzer havolasi joriy bo‘lim yo‘lini saqlaydi
  assert.equal(ilovaKirishYoliYasa('/ilova/profil', '?tg=profil&tab=ignored'), '/ilova/profil?tg=profil')
  assert.equal(ilovaKirishYoliYasa('/ilova/audio', ''), '/ilova/audio')
})

test('K03: barcha 5 ta sahifa fayli mavjud, 301/308 redirect yo‘q va AudioMarkaz qobiqdan chiqmaydi', () => {
  const bolimFayllari = [
    'app/ilova/testlar/page.js',
    'app/ilova/duel/page.js',
    'app/ilova/reyting/page.js',
    'app/ilova/profil/page.js',
    'app/ilova/audio/page.js',
  ]
  for (const rel of bolimFayllari) {
    const p = path.join(ROOT, rel)
    assert.equal(fs.existsSync(p), true, `${rel} mavjud bo‘lishi kerak`)
    const src = fs.readFileSync(p, 'utf8')
    assert.equal(/redirect\s*\(/i.test(src), false, `${rel} da redirect bo‘lmasligi shart`)
  }

  const asosiy = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')
  const holatHook = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/useIlovaKursHolat.js'), 'utf8')
  assert.match(asosiy, /s\.tab === 'audio'/)
  assert.match(asosiy, /<AudioKitobJoy kurs=\{audioKurs\} \/>/)
  assert.match(asosiy, /ilovaYoldanBolimOl\(window\.location\.pathname,\s*window\.location\.search\)/)
  assert.match(asosiy, /if \(qaytish\) setQaytish\(''\)/)
  assert.match(holatHook, /const joriyQavat = Number\(window\.history\.state\?\.jdaQavat\) \|\| 0/)

  // K05: ornatilganIlovaYoli yangi /ilova/* da yangi scope, eski /ilova/kurs da esa ikki tomonlama mos /ilova/kurs ni saqlaydi
  assert.equal(ilovaOrnatilganManzilYasa('/ilova/testlar', ''), '/ilova/testlar')
  assert.equal(ilovaOrnatilganManzilYasa('/ilova/audio', ''), '/ilova/audio')
  assert.equal(ilovaOrnatilganManzilYasa('/ilova/profil', '?tg=profil'), '/ilova/profil?tg=profil')
  assert.equal(ilovaOrnatilganManzilYasa('/ilova/duel', '?duel=ab12cd'), '/ilova/duel?duel=AB12CD')
  assert.equal(ilovaOrnatilganManzilYasa('/ilova/kurs', '?tab=testlar'), '/ilova/kurs?tab=testlar')
  assert.equal(ilovaOrnatilganManzilYasa('/ilova', ''), '/ilova')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')

test('Mobil brauzer ilovaga kirishni qat’iy to‘sadi: faqat standalone yoki kompyuter ichkariga kiradi', () => {
  const kursIlova = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')
  const modallar = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaModallarQobiq.jsx'), 'utf8')
  const boshSahifa = fs.readFileSync(path.join(ROOT, 'app/page.js'), 'utf8')

  // ?tg= bypass olib tashlangan bo'lishi shart
  assert.equal(/tgQaytish/.test(kursIlova), false)
  // Mobil brauzer "Desktop site" rejimini ham ushlab qolishi shart
  assert.match(kursIlova, /pointer: coarse/)
  assert.match(kursIlova, /if \(!mobil \|\| standalone\)/)

  // O'rnatish oynasida (Android va iOS) saytdan "Ilovani ochish" tugmasi bo'lmasligi shart
  assert.equal(/Ilovani ochish/.test(modallar), false)
  assert.equal(/#ochish/.test(modallar), false)
  assert.match(modallar, /Telefonda ilova faqat o‘rnatilgan holatda ishlaydi/)
  assert.match(modallar, /android\.mp4\?v=ovoz2/)

  // Bosh sahifada "Ilovaga kirish" faqat kompyuterda ko'rinadi, telefonda faqat o'rnatish va yo'riqnoma
  assert.match(boshSahifa, /\{kompyuterQurilma && \(/)
  assert.match(boshSahifa, /android:\s*\{\s*src:\s*"\/ilova\/kurs\/yorliq\/android\.mp4\?v=ovoz2"/)
})

test('Fon qatlami (-z-10) va data-markaz chegarasi kirish, test va mashq oynalarini yopmaydi', () => {
  const kursIlova = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')
  const kirishCss = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaKirishShishasi.module.css'), 'utf8')
  const quizCss = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaQuizShishasi.module.css'), 'utf8')
  const testCss = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaTestShishasi.module.css'), 'utf8')

  assert.match(kursIlova, /jda-ilova-qobiq jda-ilova-fon relative isolate min-h-\[100dvh\]/)
  assert.match(kursIlova, /jda-yengil-fon jda-markaz-foni pointer-events-none fixed inset-0 -z-10/)
  assert.equal(/jda-markaz-foni pointer-events-none fixed inset-0 z-0/.test(kursIlova), false)
  assert.match(kursIlova, /holat\?\.authenticated\s*&&\s*holat\?\.kirishRuxsati\s*&&\s*!s\.aktivTest\s*&&\s*!s\.aktivMashq/)

  for (const [nom, css] of [
    ['IlovaKirishShishasi.module.css', kirishCss],
    ['IlovaQuizShishasi.module.css', quizCss],
    ['IlovaTestShishasi.module.css', testCss],
  ]) {
    assert.match(css, /position:\s*relative;/, `${nom} position: relative bo‘lishi shart`)
    assert.match(css, /z-index:\s*10;/, `${nom} z-index: 10 bo‘lishi shart`)
  }
})

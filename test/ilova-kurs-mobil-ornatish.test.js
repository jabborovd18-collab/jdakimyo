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

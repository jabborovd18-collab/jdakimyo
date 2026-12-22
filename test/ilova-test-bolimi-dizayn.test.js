import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()

const WEBP_FAYLLAR = [
  'public/ilova/kurs/rasmlar/test-hub-sinf.webp',
  'public/ilova/kurs/rasmlar/test-sinf-7.webp',
  'public/ilova/kurs/rasmlar/test-sinf-8.webp',
  'public/ilova/kurs/rasmlar/test-sinf-9.webp',
  'public/ilova/kurs/rasmlar/test-sinf-10.webp',
  'public/ilova/kurs/rasmlar/test-natija-alo.webp',
  'public/ilova/kurs/rasmlar/test-natija-orta.webp',
  'public/ilova/kurs/rasmlar/test-natija-past.webp',
]

test('Test bo‘limi 3D rasmlari: 8 ta WebP fayl mavjud, haqiqiy RIFF/WEBP va 150 KB dan kichik', () => {
  for (const rel of WEBP_FAYLLAR) {
    const abs = path.join(ROOT, rel)
    assert.ok(fs.existsSync(abs), `${rel} topilmadi`)
    const buf = fs.readFileSync(abs)
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `${rel} RIFF emas`)
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `${rel} WEBP emas`)
    assert.ok(buf.length < 150 * 1024, `${rel} hajmi juda katta (${buf.length} bayt)`)
  }
})

test('Test Bosh oynasi va Ishchi oyna: xotira, Back interceptor, Hub xato ko‘rsatish va bo‘sh Abituriyent yashirilishi', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaTestlarBolimi.jsx'), 'utf8')
  const kursIlova = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')

  assert.match(kod, /const TEST_OYNA_XOTIRA = new Map\(\)/)
  assert.match(kod, /function raqamFormatla\(n\)/)
  assert.match(kod, /if \(abituriyentBor\) turlar\.abituriyent = 'Abituriyent'/)
  assert.match(kod, /registerBackInterceptor\([\s\S]*setKorinish\('bosh'\)/)
  assert.match(kod, /xato\?\.id === hubStat\.jarayondaTest\.id/)
  assert.match(kod, /ochilmoqda === hubStat\.jarayondaTest\.id/)
  assert.match(kod, /if \(kursFiltr \|\| boshlangichTur\) setKorinish\('ishchi'\)/)
  assert.match(kursIlova, /<IlovaTestlarBolimi[\s\S]*registerBackInterceptor=\{s\.registerBackInterceptor\}/)
})

test('Test yechish ekrani va Duel mosligi: bo‘sh fallback .ekran ichida, xavfBtn ajratilgan, Duel klasslari butun', () => {
  const ekran = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaTestEkrani.jsx'), 'utf8')
  const quizCss = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaQuizShishasi.module.css'), 'utf8')

  assert.match(ekran, /if \(!savollar\.length\)[\s\S]*className=\{`\$\{shisha\.ekran\}/)
  assert.match(ekran, /tasdiqModal === 'yakunlash'[\s\S]*shisha\.xavfBtn/)
  assert.match(ekran, /try \{ oyna\.showModal\(\) \} catch \{\}/)

  for (const cls of ['.duel', '.savol', '.javoblar', '.javob', '.variant', '.belgi', '.bosqich', '.variantRasmi', '.kattalashtir', '.xavfBtn']) {
    assert.ok(quizCss.includes(cls), `IlovaQuizShishasi.module.css da ${cls} yo‘q`)
  }
})

test('Natija va tahlil oynasi: 3 darajali 3D ramzlar, rAF scroll cleanup, 0 XP izohi, kalitYopiq va !onQaytaYech kengligi', () => {
  const natija = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaTestNatijaEkrani.jsx'), 'utf8')
  const css = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaTestShishasi.module.css'), 'utf8')

  assert.match(natija, /test-natija-alo\.webp/)
  assert.match(natija, /test-natija-orta\.webp/)
  assert.match(natija, /test-natija-past\.webp/)
  assert.match(natija, /window\.requestAnimationFrame/)
  assert.match(natija, /window\.cancelAnimationFrame/)
  assert.doesNotMatch(natija, /setTimeout\(/)
  assert.match(natija, /natija\.berilganXp === 0/)
  assert.match(natija, /ctaYordamchiToliq/)
  assert.match(natija, /baho\.kalitYopiq/)
  assert.doesNotMatch(css, /\.halqaYoy/)
})

test('Test bo‘limi fayllarida kirill harflari yo‘q', () => {
  const fayllar = [
    'app/ilova/kurs/IlovaTestlarBolimi.jsx',
    'app/ilova/kurs/IlovaTestEkrani.jsx',
    'app/ilova/kurs/IlovaTestNatijaEkrani.jsx',
    'app/ilova/kurs/IlovaTestShishasi.module.css',
    'app/ilova/kurs/IlovaQuizShishasi.module.css',
  ]
  for (const rel of fayllar) {
    const matn = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    assert.doesNotMatch(matn, /[\u0400-\u04FF]/, `${rel} ichida kirill harfi topildi`)
  }
})

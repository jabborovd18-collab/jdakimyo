import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { register } from 'node:module'

register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const {
  SPRINT_DAVOMIYLIK_MS,
  SPRINT_SAVOL_SONI,
  SPRINT_SAVOLLAR,
  sprintRaundSavollarYasa,
  sprintKlientSavollari,
  sprintComboMulti,
  sprintBallHisobla,
} = await import('../games/formula-sprint/savollar.js')

const {
  toshkentKunChegarasi,
  kechagiToshkentKuni,
  KUNLIK_TOPSHIRIQLAR_SHABLON,
  KUNLIK_TOPSHIRIQLAR_HAVZA,
  kunlikTopshiriqlarTanla,
} = await import('@/games/progress')

const { REFERAL_BONUS_LP } = await import('@/games/referal')

const ROOT = path.resolve(import.meta.dirname, '..')

function walkFiles(dir, exts = ['.js', '.jsx']) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full, exts))
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full)
  }
  return out
}

describe('Formula Sprint savollar banki va ball hisoblash', () => {
  test('160 ta kimyoviy savol unikal, to‘liq va to‘g‘ri indekslarga ega', () => {
    assert.equal(SPRINT_SAVOLLAR.length, 160)
    assert.equal(SPRINT_DAVOMIYLIK_MS, 60_000)
    assert.equal(SPRINT_SAVOL_SONI, 30)

    const ids = new Set()
    const matnlar = new Set()
    let hasSubscript = 0
    for (const q of SPRINT_SAVOLLAR) {
      assert.ok(!ids.has(q.id), `Takroriy id: ${q.id}`)
      ids.add(q.id)
      assert.ok(!matnlar.has(q.savol), `Takroriy savol: ${q.id}`)
      matnlar.add(q.savol)
      assert.ok(['nom', 'formula', 'oks', 'sinf'].includes(q.tur), `Noto‘g‘ri tur: ${q.tur}`)
      assert.ok(q.savol && q.savol.length >= 8, `Qisqa savol: ${q.id}`)
      assert.equal(q.variantlar.length, 4, `${q.id} da 4 ta variant bo‘lishi shart`)
      assert.equal(new Set(q.variantlar).size, 4, `${q.id} da dublikat variant bor`)
      assert.ok(Number.isInteger(q.togriIdx) && q.togriIdx >= 0 && q.togriIdx < 4, `${q.id} togriIdx xato`)
      assert.ok(q.izoh && q.izoh.length >= 6, `${q.id} izoh bo‘sh`)
      if (/[₀-₉⁰-⁹⁺⁻]/.test(q.savol + q.variantlar.join(' '))) hasSubscript += 1
    }
    assert.ok(hasSubscript >= 35, 'Kimyoviy indekslar keng ishlatilgan bo‘lishi kerak')
  })

  test('sprintRaundSavollarYasa deterministik va sprintKlientSavollari javobni yashiradi', () => {
    const r1 = sprintRaundSavollarYasa(202701, 30)
    const r2 = sprintRaundSavollarYasa(202701, 30)
    const r3 = sprintRaundSavollarYasa(999111, 30)

    assert.equal(r1.length, 30)
    assert.deepEqual(r1, r2)
    assert.notDeepEqual(r1.map((q) => q.id), r3.map((q) => q.id))

    // Asl to‘g‘ri variant matni aralashtirilgandan keyin ham mos kelishini tekshiramiz
    for (const q of r1) {
      const orig = SPRINT_SAVOLLAR.find((s) => s.id === q.id)
      assert.ok(orig)
      assert.equal(q.variantlar[q.togriIdx], orig.variantlar[orig.togriIdx])
    }

    const klient = sprintKlientSavollari(r1)
    assert.equal(klient.length, 30)
    for (let i = 0; i < klient.length; i += 1) {
      assert.equal(klient[i].idx, i)
      assert.equal('togriIdx' in klient[i], false, 'Klientga togriIdx yuborilmasligi shart!')
      assert.equal('izoh' in klient[i], false, 'Klientga izoh yuborilmasligi shart!')
    }
  })

  test('combo koeffitsiyentlari, tezlik bonusi, dublikat idx va LP chegaralari', () => {
    assert.equal(sprintComboMulti(0), 1)
    assert.equal(sprintComboMulti(2), 1)
    assert.equal(sprintComboMulti(3), 2)
    assert.equal(sprintComboMulti(5), 2)
    assert.equal(sprintComboMulti(6), 3)
    assert.equal(sprintComboMulti(9), 3)
    assert.equal(sprintComboMulti(10), 5)
    assert.equal(sprintComboMulti(18), 5)

    const savollar = sprintRaundSavollarYasa(77, 15)
    // 12 ta ketma-ket to‘g‘ri, hammasi tez (2000 ms) + 1 ta dublikat idx=0 + 1 ta xato + 1 ta invalid idx
    const javoblar = []
    for (let i = 0; i < 12; i += 1) {
      javoblar.push({ idx: i, tanlov: savollar[i].togriIdx, vaqtMs: 2000 })
    }
    javoblar.push({ idx: 0, tanlov: savollar[0].togriIdx, vaqtMs: 1000 }) // dublikat e’tiborsiz
    javoblar.push({ idx: 12, tanlov: (savollar[12].togriIdx + 1) % 4, vaqtMs: 2000 }) // xato
    javoblar.push({ idx: 99, tanlov: 0, vaqtMs: 1000 }) // invalid idx

    const res = sprintBallHisobla(javoblar, savollar)
    assert.equal(res.togriSoni, 12)
    assert.equal(res.xatoSoni, 1)
    assert.equal(res.maxCombo, 12)
    assert.equal(res.lpMiqdor, 2)
    // 2×(10+5) + 3×(20+5) + 4×(30+5) + 3×(50+5) = 30 + 75 + 140 + 165 = 410
    assert.equal(res.ball, 410)

    // 4 ta to‘g‘ri -> 0 LP
    const res4 = sprintBallHisobla(
      savollar.slice(0, 4).map((q, idx) => ({ idx, tanlov: q.togriIdx, vaqtMs: 4500 })),
      savollar,
    )
    assert.equal(res4.lpMiqdor, 0)
    assert.equal(res4.ball, 10 + 10 + 20 + 20)

    // 5 ta to‘g‘ri -> 1 LP
    const res5 = sprintBallHisobla(
      savollar.slice(0, 5).map((q, idx) => ({ idx, tanlov: q.togriIdx, vaqtMs: 4500 })),
      savollar,
    )
    assert.equal(res5.lpMiqdor, 1)
  })
})

describe('Toshkent vaqti (UTC+5), kunlik topshiriqlar va referal konstantlari', () => {
  test('toshkentKunChegarasi va kechagiToshkentKuni yarim tun chegarasida aniq ishlaydi', () => {
    // 2027-01-01 19:30 UTC === 2027-01-02 00:30 Toshkent
    const t = new Date('2027-01-01T19:30:00Z')
    const { bugun, boshi, ertaga } = toshkentKunChegarasi(t)
    assert.equal(bugun, '2027-01-02')
    assert.equal(boshi.toISOString(), '2027-01-01T19:00:00.000Z')
    assert.equal(ertaga.toISOString(), '2027-01-02T19:00:00.000Z')
    assert.equal(kechagiToshkentKuni(t), '2027-01-01')

    assert.equal(KUNLIK_TOPSHIRIQLAR_SHABLON.length, 3)
    assert.equal(KUNLIK_TOPSHIRIQLAR_HAVZA.length, 12)
    assert.equal(new Set(KUNLIK_TOPSHIRIQLAR_HAVZA.map((t) => t.id)).size, 12)
    const d1 = kunlikTopshiriqlarTanla('2027-01-02')
    const d1Again = kunlikTopshiriqlarTanla('2027-01-02')
    assert.equal(d1.length, 3)
    assert.deepEqual(d1, d1Again)
    assert.equal(new Set(d1.map((t) => t.guruh)).size, 3)
    assert.equal(REFERAL_BONUS_LP, 3)
  })

  test('app/tg va games UI fayllarida oddiy emoji yo‘q (faqat SVG ikonkalar)', () => {
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u
    const files = [
      ...walkFiles(path.join(ROOT, 'app', 'tg')),
      ...walkFiles(path.join(ROOT, 'games')),
    ]
    assert.ok(files.length >= 10)
    const hits = []
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8')
      const lines = text.split(/\r?\n/)
      for (let i = 0; i < lines.length; i += 1) {
        if (emojiRe.test(lines[i])) {
          hits.push(`${path.relative(ROOT, f)}:${i + 1} -> ${lines[i].trim()}`)
        }
      }
    }
    assert.deepEqual(hits, [], `UI ichida oddiy emoji topildi:\n${hits.join('\n')}`)
  })
})

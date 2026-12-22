import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { SINF_KROSSVORDLAR } from '../app/ilova/kurs/arenaKrossvordlar.js'
import sahifa from '../app/ilova/kurs/arenaOyinlar.js'

test('SINF_KROSSVORDLAR: 30 ta sinf krossvordi (9-sinf: 12, 10-sinf: 18) va 419 ta so‘z 0 to‘qnashuv bilan yaroqli', () => {
  assert.equal(SINF_KROSSVORDLAR.length, 30)

  const s9 = SINF_KROSSVORDLAR.filter((c) => c.sinf === 9)
  const s10 = SINF_KROSSVORDLAR.filter((c) => c.sinf === 10)
  assert.equal(s9.length, 12)
  assert.equal(s10.length, 18)

  assert.deepEqual(
    s9.map((c) => c.num),
    Array.from({ length: 12 }, (_, i) => i + 1),
  )
  assert.deepEqual(
    s10.map((c) => c.num),
    Array.from({ length: 18 }, (_, i) => i + 1),
  )

  let jamiSoz = 0
  let qoshBoshlanish = 0

  for (const cw of SINF_KROSSVORDLAR) {
    assert.ok(cw.nomi && cw.nomi.trim().length > 3, `nomi bo‘sh: ${cw.sinf}#${cw.num}`)
    assert.ok(Number.isInteger(cw.zona) && cw.zona >= 0 && cw.zona < 8)
    assert.ok(cw.w >= 10 && cw.w < 100 && cw.h >= 10 && cw.h < 100)
    assert.ok(Array.isArray(cw.rows) && cw.rows.length >= 13)
    assert.equal(/[\u0400-\u04FF]/.test(cw.nomi), false, `kirill nomi: ${cw.nomi}`)

    const sol = new Map()
    const marks = new Map()
    let maxW = 0
    let maxH = 0

    for (const [x, y, dir, javob, savol] of cw.rows) {
      assert.ok(Number.isInteger(x) && x >= 0 && x < 100)
      assert.ok(Number.isInteger(y) && y >= 0 && y < 100)
      assert.ok(dir === 0 || dir === 1)
      assert.match(javob, /^[A-Z]+$/, `yaroqsiz javob: ${cw.sinf}#${cw.num} ${javob}`)
      assert.ok(typeof savol === 'string' && savol.trim().length >= 8)
      assert.equal(/[\u0400-\u04FF]/.test(savol), false, `kirill savol: ${cw.sinf}#${cw.num} ${savol}`)

      for (let j = 0; j < javob.length; j += 1) {
        const u = x + (dir ? 0 : j)
        const v = y + (dir ? j : 0)
        maxW = Math.max(maxW, u + 1)
        maxH = Math.max(maxH, v + 1)
        const p = v * 100 + u
        const prev = sol.get(p)
        if (prev) {
          assert.equal(prev, javob[j], `Kesishma xatosi ${cw.sinf}#${cw.num} @ (${u},${v}): ${prev} vs ${javob[j]}`)
        } else {
          sol.set(p, javob[j])
        }
      }

      const startKey = y * 100 + x
      const list = marks.get(startKey) || []
      list.push(dir)
      marks.set(startKey, list)
      jamiSoz += 1
    }

    assert.equal(maxW, cw.w, `w mos emas: ${cw.sinf}#${cw.num}`)
    assert.equal(maxH, cw.h, `h mos emas: ${cw.sinf}#${cw.num}`)

    for (const dirs of marks.values()) {
      assert.ok(dirs.length <= 2)
      if (dirs.length === 2) {
        assert.notEqual(dirs[0], dirs[1], `Bir xil yo‘nalishda ikki so‘z: ${cw.sinf}#${cw.num}`)
        qoshBoshlanish += 1
      }
    }
  }

  assert.equal(jamiSoz, 419)
  assert.equal(qoshBoshlanish, 20)
})

test('arenaOyinlar sahifasi: 34 ta krossvord xavfsiz joylangan, skript sintaksisi toza va eski 4 ta krossvord saqlangan', () => {
  assert.equal(typeof sahifa, 'string')
  assert.equal(sahifa.includes('__JDA_SINF_KROSSVORDLAR__'), false)

  const scriptOpen = sahifa.indexOf('<script>')
  const scriptClose = sahifa.lastIndexOf('</script>')
  assert.ok(scriptOpen > 0 && scriptClose > scriptOpen)

  const scriptBody = sahifa.slice(scriptOpen + '<script>'.length, scriptClose)
  assert.equal(scriptBody.toLowerCase().includes('</script>'), false)

  // Embedded <script> sintaksisini real V8 kompilyatorida tekshirish
  assert.doesNotThrow(() => new vm.Script(scriptBody, { filename: 'arenaOyinlar-inline.js' }))

  // books massivini ajratib tekshirish: 0..3 eski krossvordlar + 4..15 (9-sinf) + 16..33 (10-sinf)
  const qatorOl = (bosh) => {
    const line = scriptBody.split('\n').find((q) => q.startsWith(bosh))
    assert.ok(line, `Skriptda topilmadi: ${bosh}`)
    return line
  }

  const snippet = [
    qatorOl('const words={'),
    qatorOl('const sets=['),
    qatorOl('const bigRows=['),
    qatorOl('const sinfBooks='),
    qatorOl('const books=['),
    qatorOl('const escC='),
    ';({ books, escC })',
  ].join('\n')
  const res = vm.runInNewContext(snippet)

  assert.equal(res.books.length, 34)
  assert.equal(res.books[0][0], 'Kimyo olami')
  assert.equal(res.books[1][0], 'Metallar va gazlar')
  assert.equal(res.books[2][0], 'Elementlar')
  assert.equal(res.books[3][0], 'Kimyo alifbosi')

  assert.equal(res.books[4][0], 'Elektrolitlar va ion almashinish')
  assert.equal(res.books[4][3], 9)
  assert.equal(res.books[4][4], 1)

  assert.equal(res.books[15][0], 'Temir va metallurgiya')
  assert.equal(res.books[15][3], 9)
  assert.equal(res.books[15][4], 12)

  assert.equal(res.books[16][0], 'Organik kimyo tarixi va Butlerov nazariyasi')
  assert.equal(res.books[16][3], 10)
  assert.equal(res.books[16][4], 1)

  assert.equal(res.books[33][0], 'Organik sanoat va ekologiya')
  assert.equal(res.books[33][3], 10)
  assert.equal(res.books[33][4], 18)

  // HTML belgilari xavfsiz ekranlanishi (>C=O kabi)
  assert.equal(res.escC('Aldegid >C=O & "test"'), 'Aldegid &gt;C=O &amp; &quot;test&quot;')

  // 360px mobil ekran himoya CSS va filtr almashishda scrollTo(0,0) mavjudligi
  assert.equal(sahifa.includes('.cwx .badge{flex:none}'), true)
  assert.equal(sahifa.includes('.cwx .pack>div{min-width:0;flex:1}'), true)
  assert.equal(sahifa.includes('.cwx .tiny{flex:none;white-space:nowrap}'), true)
  assert.equal(scriptBody.includes('function setCwFilter(f){cwFilter=f;library();scrollTo(0,0)}'), true)

  // Har bir 34 ta krossvord openBook algoritmidan 0 to‘qnashuv bilan o‘tishi
  for (let k = 0; k < res.books.length; k += 1) {
    const [, , rows] = res.books[k]
    const sol = {}
    for (const [x, y, dir, answer] of rows) {
      ;[...answer].forEach((ch, j) => {
        const p = (y + (dir ? j : 0)) * 100 + (x + (dir ? 0 : j))
        if (sol[p] && sol[p] !== ch) {
          throw new Error(`books[${k}] kesishma xatosi @ ${p}`)
        }
        sol[p] = ch
      })
    }
  }
})

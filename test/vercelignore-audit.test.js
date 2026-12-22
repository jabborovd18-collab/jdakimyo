import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const VERCELIGNORE_PATH = path.join(ROOT, '.vercelignore')

function qoidalarniOqi() {
  return fs
    .readFileSync(VERCELIGNORE_PATH, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
}

function barchaFayllar(dir, prefiks = '') {
  const natija = []
  const toliq = path.join(ROOT, dir)
  if (!fs.existsSync(toliq)) return natija
  for (const entry of fs.readdirSync(toliq, { withFileTypes: true })) {
    const nisbiy = prefiks ? `${prefiks}/${entry.name}` : `${dir}/${entry.name}`
    if (entry.isDirectory()) {
      natija.push(...barchaFayllar(nisbiy, nisbiy))
    } else {
      natija.push(nisbiy)
    }
  }
  return natija
}

function vercelIgnoreMosmi(faylYoli, qoidalar) {
  let ehtiyot = false
  for (const xom of qoidalar) {
    const inkor = xom.startsWith('!')
    const qoida = inkor ? xom.slice(1) : xom
    const faqatPapka = qoida.endsWith('/')
    const ildizgaBogliq = qoida.startsWith('/')
    const toza = qoida.replace(/^\/+/, '').replace(/\/+$/, '')

    let mos = false
    if (faqatPapka) {
      if (ildizgaBogliq) {
        mos = faylYoli === toza || faylYoli.startsWith(`${toza}/`)
      } else {
        mos = faylYoli.split('/').slice(0, -1).includes(toza)
      }
    } else {
      const regex = new RegExp(
        `^${toza.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`,
      )
      if (ildizgaBogliq) {
        mos = regex.test(faylYoli)
      } else {
        mos = faylYoli.split('/').some((seg) => regex.test(seg))
      }
    }

    if (mos) ehtiyot = !inkor
  }
  return ehtiyot
}

test('.vercelignore ichidagi papka qoidalari ildizga bog‘langan bo‘lishi shart', () => {
  const qoidalar = qoidalarniOqi()
  for (const qoida of qoidalar) {
    if (qoida.endsWith('/') && !qoida.startsWith('!')) {
      assert.ok(
        qoida.startsWith('/'),
        `.vercelignore dagi "${qoida}" qoidasi ildizga bog‘lanmagan ("/${qoida}" bo‘lishi shart — aks holda ichki API papkalari ham deploydan tushib qoladi)`,
      )
    }
  }
})

test('.vercelignore app/, components/, lib/, prisma/, public/ dagi birorta faylni chiqarib tashlamaydi', () => {
  const qoidalar = qoidalarniOqi()
  assert.equal(vercelIgnoreMosmi('test/vercelignore-audit.test.js', qoidalar), true)
  assert.equal(vercelIgnoreMosmi('app/api/ilova/kurs/test/route.js', qoidalar), false)
  assert.equal(vercelIgnoreMosmi('app/api/admin/ilova-kurs/test/[id]/route.js', qoidalar), false)

  const tekshirPapkalar = ['app', 'components', 'lib', 'prisma', 'public']
  const tushibQolgan = []
  for (const papka of tekshirPapkalar) {
    for (const fayl of barchaFayllar(papka)) {
      if (vercelIgnoreMosmi(fayl, qoidalar)) {
        tushibQolgan.push(fayl)
      }
    }
  }
  assert.deepEqual(
    tushibQolgan,
    [],
    `.vercelignore ilova fayllarini deploydan chiqarib tashlayapti: ${tushibQolgan.join(', ')}`,
  )
})

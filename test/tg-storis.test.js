import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { register } from 'node:module'

register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

process.env.AUTH_SECRET ||= 'test-storis-secret-key-for-unit-tests-only-123456'

const {
  STORIS_TTL_SEC,
  storisTokenYasa,
  storisTokenTekshir,
  storisPaketYasa,
} = await import('../lib/tg-storis.js')

const ROOT = path.resolve(import.meta.dirname, '..')

describe('Telegram Storis (WebApp.shareToStory) — imzoli token va xavfsizlik', () => {
  test('storisTokenYasa va storisTokenTekshir soxta, buzilgan va eskirgan tokenlarni rad etadi', () => {
    const now = 1_798_800_000
    const token = storisTokenYasa(
      {
        tur: 'natija',
        oyinSlug: 'formula-sprint',
        sarlavha: 'Formula Sprint',
        kattaSon: '245',
        birlik: 'BALL',
        ism: 'Diyorbek Jabborov',
        ligaNomi: 'Olmos',
        ligaKod: 'olmos',
        yangiRekord: true,
        statlar: [
          { qiymat: '14', yorliq: 'To‘g‘ri' },
          { qiymat: '88%', yorliq: 'Aniqlik' },
          { qiymat: '×3', yorliq: 'Max combo' },
        ],
      },
      { nowSec: now },
    )

    const ok = storisTokenTekshir(token, { nowSec: now + 60 })
    assert.equal(ok.ok, true)
    assert.equal(ok.data.sarlavha, 'FORMULA SPRINT')
    assert.equal(ok.data.kattaSon, '245')
    assert.equal(ok.data.yangiRekord, true)
    assert.equal(ok.data.statlar.length, 3)

    // 1 belgi o‘zgartirilsa rad etiladi
    const [enc, sig] = token.split('.')
    const badEnc = (enc[0] === 'A' ? 'B' : 'A') + enc.slice(1)
    assert.equal(storisTokenTekshir(`${badEnc}.${sig}`, { nowSec: now }).ok, false)

    // Muddati tugagan token rad etiladi
    assert.equal(storisTokenTekshir(token, { nowSec: now + STORIS_TTL_SEC + 10 }).ok, false)

    // Uzunlik limiti va noto‘g‘ri format
    assert.equal(storisTokenTekshir('a'.repeat(1300), { nowSec: now }).ok, false)
    assert.equal(storisTokenTekshir('faqatbitta', { nowSec: now }).ok, false)
  })

  test('storisPaketYasa 200 belgilik Telegram storis chegarasi va widget_link formatini saqlaydi', () => {
    const paket = storisPaketYasa({
      payload: {
        tur: 'natija',
        oyinSlug: 'kimyo-haqiqat',
        sarlavha: 'Kimyo Haqiqat',
        kattaSon: '310',
        birlik: 'BALL',
        ism: 'Madina',
        ligaNomi: 'Platina',
        ligaKod: 'platina',
        yangiRekord: false,
        statlar: [],
      },
      startParam: 'chal_AB23CD45',
      tugmaMatn: 'Bellashish',
      botNomi: 'jdakimyouzbot',
      useStartApp: false,
      shortName: '',
    })

    assert.match(paket.mediaUrl, /^https:\/\/www\.jdakimyo\.uz\/api\/tg\/storis\/rasm\?t=/)
    assert.ok(paket.text.length > 10 && paket.text.length <= 200)
    assert.equal(paket.widgetLink.url, 'https://t.me/jdakimyouzbot?start=chal_AB23CD45')
    assert.equal(paket.widgetLink.name, 'Bellashish')
  })

  test('API endpointlar himoya sarlavhalari, auth, rate-limit va SVG ikon tekshiruvlari', () => {
    const postSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'storis', 'route.js'), 'utf8')
    assert.match(postSrc, /TG_API_HEADERS/)
    assert.match(postSrc, /ilovaSessiyaOl/)
    assert.match(postSrc, /tezlikOshdimiDb/)
    assert.match(postSrc, /isBanned/)
    assert.match(postSrc, /storisPaketYasa/)

    const rasmSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'storis', 'rasm', 'route.js'), 'utf8')
    assert.match(rasmSrc, /TG_API_HEADERS/)
    assert.match(rasmSrc, /storisTokenTekshir/)
    assert.match(rasmSrc, /ImageResponse/)

    const ikonSrc = fs.readFileSync(path.join(ROOT, 'games', '_sdk', 'TgIkonlar.jsx'), 'utf8')
    assert.match(ikonSrc, /export function TgStorisIkon\b/)
    assert.equal(/<text\b/.test(ikonSrc), false)
  })

  test('editorial Storis shriftlari (Arial Black, Times New Roman) va aktivlar mavjud', () => {
    const requiredFiles = [
      ['public', 'fonts', 'storis', 'ariblk.ttf'],
      ['public', 'fonts', 'storis', 'times.ttf'],
      ['public', 'fonts', 'storis', 'timesi.ttf'],
      ['public', 'ilova', 'arena', 'share', 'jda-logo-lockup.png'],
      ['public', 'ilova', 'arena', 'share', 'storis-lab.jpg'],
    ]
    for (const parts of requiredFiles) {
      const full = path.join(ROOT, ...parts)
      assert.ok(fs.existsSync(full), `Aktiv topilmadi: ${parts.join('/')}`)
      assert.ok(fs.statSync(full).size > 10_000, `Aktiv juda kichik: ${parts.join('/')}`)
    }
    const cfg = fs.readFileSync(path.join(ROOT, 'next.config.mjs'), 'utf8')
    assert.match(cfg, /'\/api\/tg\/storis\/rasm':/)

    const rasmSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'storis', 'rasm', 'route.js'), 'utf8')
    assert.match(rasmSrc, /export const maxDuration\s*=\s*30/)

    const bridgeSrc = fs.readFileSync(path.join(ROOT, 'games', '_sdk', 'useTgBridge.js'), 'utf8')
    assert.match(bridgeSrc, /is_premium/)
    assert.match(bridgeSrc, /widget_link/)

    // 7-liga: zumrad va alximik ruxsat etilgan
    const zumTok = storisTokenYasa({ tur: 'profil', ligaKod: 'zumrad', ligaNomi: 'Zumrad', kattaSon: '3100' })
    assert.equal(storisTokenTekshir(zumTok).data.ligaKod, 'zumrad')
    const alxTok = storisTokenYasa({ tur: 'profil', ligaKod: 'alximik', ligaNomi: 'Alximik', kattaSon: '6200' })
    assert.equal(storisTokenTekshir(alxTok).data.ligaKod, 'alximik')

    // pazl va redox server endpointda qo'llab-quvvatlanadi
    const postSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'storis', 'route.js'), 'utf8')
    assert.match(postSrc, /oyinSlug === 'pazl' \|\| oyinSlug === 'redox'/)
  })
})

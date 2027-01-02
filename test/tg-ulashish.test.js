import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { register } from 'node:module'

register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const { ulashishKartaYasa, tgLaunchUrlYasa, SHARE_BANNERLAR } = await import('../lib/tg-ulashish.js')

const ROOT = path.resolve(import.meta.dirname, '..')

describe('Telegram rasmli + tugmali ulashish kartalari (Shashka uslubi)', () => {
  test('tgLaunchUrlYasa start, startapp va shortName variantlarini to‘g‘ri yasaydi', () => {
    assert.equal(
      tgLaunchUrlYasa('chal_AB12CD', { useStartApp: false, botNomi: 'jdakimyouzbot', shortName: '' }),
      'https://t.me/jdakimyouzbot?start=chal_AB12CD',
    )
    assert.equal(
      tgLaunchUrlYasa('oyin_formula-sprint', { useStartApp: true, botNomi: 'jdakimyouzbot', shortName: '' }),
      'https://t.me/jdakimyouzbot?startapp=oyin_formula-sprint',
    )
    assert.equal(
      tgLaunchUrlYasa('arena', { useStartApp: false, botNomi: 'jdakimyouzbot', shortName: 'arena' }),
      'https://t.me/jdakimyouzbot/arena?startapp=arena',
    )
    // Zararli belgilar tozalanadi
    assert.equal(
      tgLaunchUrlYasa('chal_AB12&x=1', { useStartApp: false, botNomi: '@jdakimyouzbot', shortName: '' }),
      'https://t.me/jdakimyouzbot?start=chal_AB12x1',
    )
  })

  test('ulashishKartaYasa 4 turda ham to‘liq InlineQueryResultArticle va inline tugma qaytaradi', () => {
    const cases = [
      {
        tur: 'arena',
        ijrochiIsm: 'Diyorbek Jabborov',
        jamiLp: 4120,
        ligaNomi: 'Olmos',
        expectedStart: 'start=arena',
        expectedBtn: 'O‘ynash',
        expectedBanner: SHARE_BANNERLAR.arena,
        expectedTitle: 'Do‘stni chaqirish — Kimyo Arenasi',
      },
      {
        tur: 'ref',
        ijrochiIsm: 'Ali',
        jamiLp: 120,
        ligaNomi: 'Kumush',
        refKod: '987654321',
        bonusLp: 3,
        expectedStart: 'start=ref_987654321',
        expectedBtn: 'O‘ynash',
        expectedBanner: SHARE_BANNERLAR.ref,
        expectedTitle: 'Do‘stni taklif qilish (+3 LP)',
      },
      {
        tur: 'oyin',
        oyinSlug: '2048',
        oyinNomi: 'Elementlar 2048',
        ijrochiIsm: 'Madina',
        jamiLp: 55,
        ligaNomi: 'Bronza',
        rekordBall: 16384,
        expectedStart: 'start=oyin_2048',
        expectedBtn: 'O‘ynash',
        expectedBanner: SHARE_BANNERLAR['2048'],
        expectedTitle: 'Elementlar 2048 — Do‘stni chaqirish',
      },
      {
        tur: 'chal',
        oyinSlug: 'formula-sprint',
        oyinNomi: 'Formula Sprint',
        chalKod: 'ab23cd45',
        chalBall: 145,
        chalTogri: 9,
        ijrochiIsm: 'Sardor',
        expectedStart: 'start=chal_AB23CD45',
        expectedBtn: 'Bellashuvni boshlash',
        expectedBanner: SHARE_BANNERLAR['formula-sprint'],
        expectedTitle: 'Formula Sprint — Bellashuvga chaqirish',
      },
    ]

    for (const c of cases) {
      const karta = ulashishKartaYasa({ ...c, useStartApp: false, botNomi: 'jdakimyouzbot', shortName: '' })
      const r = karta.result
      assert.equal(r.type, 'article')
      assert.equal(r.title, c.expectedTitle)
      assert.ok(r.description.length > 10 && r.description.length <= 128)
      assert.equal(r.thumbnail_url, c.expectedBanner)
      assert.equal(r.thumbnail_width, 1280)
      assert.equal(r.thumbnail_height, 720)
      assert.match(r.thumbnail_url, /^https:\/\/.*\.jpg$/)
      const imc = r.input_message_content
      assert.ok(imc, `${c.tur}: input_message_content yo‘q`)
      assert.equal(imc.parse_mode, 'HTML')
      assert.ok(imc.message_text.length > 20 && imc.message_text.length <= 1024)
      assert.equal(imc.link_preview_options?.is_disabled, false)
      assert.equal(imc.link_preview_options?.url, c.expectedBanner)
      assert.equal(imc.link_preview_options?.prefer_large_media, true)
      assert.equal(imc.link_preview_options?.show_above_text, true)
      const btn = r.reply_markup?.inline_keyboard?.[0]?.[0]
      assert.ok(btn, `${c.tur}: inline tugma yo‘q`)
      assert.equal(btn.text, c.expectedBtn)
      assert.ok(btn.url.includes(c.expectedStart), `${c.tur}: url xato -> ${btn.url}`)
    }
  })

  test('HTML injection escape qilinadi va rekord 0 bo‘lsa liga + LP chiqadi', () => {
    const karta = ulashishKartaYasa({
      tur: 'oyin',
      oyinSlug: 'kimyo-haqiqat',
      oyinNomi: 'Kimyo Haqiqat',
      ijrochiIsm: '<script>alert(1)</script> & <b>X</b>',
      jamiLp: 35,
      ligaNomi: 'Bronza',
      rekordBall: 0,
      useStartApp: false,
      botNomi: 'jdakimyouzbot',
      shortName: '',
    })
    const txt = karta.result.input_message_content.message_text
    assert.equal(txt.includes('<script>'), false)
    assert.ok(txt.includes('&lt;script&gt;'))
    assert.ok(txt.includes('&amp;'))
    assert.equal(txt.includes('Rekord: 0'), false)
    assert.ok(txt.includes('35 LP · Bronza'))
  })

  test('barcha 4 ta 16:9 JPEG banner public/ilova/arena/share/ ichida mavjud va haqiqiy JPEG', () => {
    const dir = path.join(ROOT, 'public', 'ilova', 'arena', 'share')
    for (const file of ['arena.jpg', 'formula-sprint.jpg', 'kimyo-haqiqat.jpg', '2048.jpg']) {
      const full = path.join(dir, file)
      assert.ok(fs.existsSync(full), `Banner topilmadi: ${file}`)
      const buf = fs.readFileSync(full)
      assert.ok(buf.length > 10_000 && buf.length < 300_000, `${file} hajmi kutilmagan: ${buf.length}`)
      assert.equal(buf[0], 0xff, `${file} JPEG magic byte 0 xato`)
      assert.equal(buf[1], 0xd8, `${file} JPEG magic byte 1 xato`)
      assert.equal(buf[2], 0xff, `${file} JPEG magic byte 2 xato`)
    }
  })

  test('API route, lib/telegram va webhook barcha kerakli himoya va inline hooklarga ega', () => {
    const apiSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'ulashish', 'route.js'), 'utf8')
    assert.match(apiSrc, /TG_API_HEADERS/)
    assert.match(apiSrc, /ilovaSessiyaOl/)
    assert.match(apiSrc, /tezlikOshdimiDb/)
    assert.match(apiSrc, /isBanned/)
    assert.match(apiSrc, /tayyorUlashishYarat/)

    const tgSrc = fs.readFileSync(path.join(ROOT, 'lib', 'telegram.js'), 'utf8')
    assert.match(tgSrc, /export async function tayyorUlashishYarat/)
    assert.match(tgSrc, /export async function inlineJavobBer/)
    assert.match(tgSrc, /export async function botImkoniyatlariOl/)
    assert.match(tgSrc, /'inline_query'/)

    const whSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'telegram', 'webhook', 'route.js'), 'utf8')
    assert.match(whSrc, /yangilik\?\.inline_query/)
    assert.match(whSrc, /inlineSorovniBajar/)
    assert.match(whSrc, /inlineJavobBer/)
    assert.match(whSrc, /INLINE_ALIAS/)
    assert.match(whSrc, /reytingQatoriniTozala/)
  })

  test('barcha 7 ta o‘yin inline kartalari, LP birligi va edge-to-edge safe-area ko‘prigi', () => {
    for (const slug of ['pazl', 'redox', 'krossvord', 'sirli-element']) {
      const k = ulashishKartaYasa({
        tur: 'oyin',
        oyinSlug: slug,
        rekordBall: 12,
        rekordBirlik: 'LP',
        botNomi: 'jdakimyouzbot',
        shortName: '',
      })
      assert.ok(k.result.description.includes('12 LP'), `${slug}: LP birligi ko‘rinmadi`)
      assert.ok(k.launchUrl.includes(`oyin_${slug}`))
    }

    const bridgeSrc = fs.readFileSync(path.join(ROOT, 'games', '_sdk', 'useTgBridge.js'), 'utf8')
    assert.match(bridgeSrc, /setBottomBarColor/)
    assert.match(bridgeSrc, /jda-tg-safe-area/)
    assert.match(bridgeSrc, /cancelled:\s*sent\s*===\s*false/)
    assert.match(bridgeSrc, /fullscreenChanged/)
    assert.match(bridgeSrc, /toggleFullscreen/)
    assert.equal(/if\s*\(plat === 'ios' \|\| plat === 'android'\)/.test(bridgeSrc), false, 'Desktop fullscreen cheklovi olib tashlangan bo‘lishi kerak')

    const ikonSrc = fs.readFileSync(path.join(ROOT, 'games', '_sdk', 'TgIkonlar.jsx'), 'utf8')
    assert.match(ikonSrc, /export function TgEkranIkon\b/)
    assert.equal(/<text\b/.test(ikonSrc), false)

    const runnerSrc = fs.readFileSync(path.join(ROOT, 'games', '_sdk', 'LegacyArenaRunner.jsx'), 'utf8')
    assert.match(runnerSrc, /jda-safe-area/)
    assert.equal(runnerSrc.includes('paddingTop:'), false, 'LegacyArenaRunner tashqi paddingTop olib tashlangan bo‘lishi kerak')

    const provSrc = fs.readFileSync(path.join(ROOT, 'app', 'tg', 'TgMiniAppProvider.jsx'), 'utf8')
    assert.match(provSrc, /allaqachonOyinda/)

    const questSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'quest', 'route.js'), 'utf8')
    assert.match(questSrc, /tezlikOshdimiDb/)

    const reytingSrc = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'reyting', 'route.js'), 'utf8')
    assert.match(reytingSrc, /tezlikOshdimiDb/)

    const arenaSrc = fs.readFileSync(path.join(ROOT, 'app', 'ilova', 'kurs', 'arenaOyinlar.js'), 'utf8')
    assert.match(arenaSrc, /jda-safe-area/)
    assert.match(arenaSrc, /#jboard\{touch-action:none/)
  })
})

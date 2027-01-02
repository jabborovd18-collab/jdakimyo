// app/api/tg/storis/rasm/route.js
// HMAC-imzoli token asosida 1080×1920 (9:16) minimalistik editorial
// Telegram Storis PNG kartasini chizib qaytaradi:
//   - Haqiqiy Arial Black + Times New Roman (Regular & Italic) TTF shriftlari
//   - Rasmiy JDA KIMYO logotipi (shaffof PNG)
//   - Pastda #080a0d fonga erib kiruvchi minimalistik kimyo kolbalari
import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { NextResponse } from 'next/server'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { storisTokenTekshir } from '@/lib/tg-storis'
import { tgBotNomiOl } from '@/lib/tg-ulashish'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 30

let aktivlarKesh = null

function aktivlarniOl() {
  if (aktivlarKesh) return aktivlarKesh
  const root = process.cwd()
  const ariblk = fs.readFileSync(path.join(root, 'public', 'fonts', 'storis', 'ariblk.ttf'))
  const times = fs.readFileSync(path.join(root, 'public', 'fonts', 'storis', 'times.ttf'))
  const timesItalic = fs.readFileSync(path.join(root, 'public', 'fonts', 'storis', 'timesi.ttf'))
  const logoBuf = fs.readFileSync(path.join(root, 'public', 'ilova', 'arena', 'share', 'jda-logo-lockup.png'))
  const labBuf = fs.readFileSync(path.join(root, 'public', 'ilova', 'arena', 'share', 'storis-lab.jpg'))

  aktivlarKesh = {
    ariblk,
    times,
    timesItalic,
    logoSrc: `data:image/png;base64,${logoBuf.toString('base64')}`,
    labSrc: `data:image/jpeg;base64,${labBuf.toString('base64')}`,
  }
  return aktivlarKesh
}

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const token = searchParams.get('t') || ''
  const tek = storisTokenTekshir(token)
  if (!tek.ok) {
    return NextResponse.json({ error: tek.error }, { status: 400, headers: TG_API_HEADERS })
  }

  const { ariblk, times, timesItalic, logoSrc, labSrc } = aktivlarniOl()
  const d = tek.data
  const bot = tgBotNomiOl()
  const sonOlcham = d.kattaSon.length >= 6 ? 156 : 196
  const birlikMatn = String(d.birlik || 'BALL').toLowerCase() === 'lp' ? 'LP' : String(d.birlik || 'ball').toLowerCase()
  const kickerOyn = d.yangiRekord
    ? 'JDA KIMYO ARENA  ·  YANGI REKORD'
    : `JDA KIMYO ARENA  ·  ${String(d.ligaNomi || 'Bronza').toUpperCase()} LIGASI`
  const kickerRang = d.yangiRekord
    ? '#e5c17b'
    : d.ligaKod === 'alximik'
      ? '#d8b4fe'
      : d.ligaKod === 'zumrad'
        ? '#6ee7b7'
        : '#9ca3af'

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#080a0d',
          color: '#ffffff',
          position: 'relative',
          fontFamily: 'Times New Roman',
        }}
      >
        {/* Pastki studiyaviy minimalistik kolbalar (fon qismi) */}
        <img
          src={labSrc}
          alt=""
          width={1080}
          height={680}
          style={{
            position: 'absolute',
            bottom: 130,
            left: 0,
            width: 1080,
            height: 680,
            objectFit: 'cover',
          }}
        />

        {/* Yuqori qism: rasmiy JDA KIMYO logotipi (Telegram Storis safe-area) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            paddingTop: 148,
            paddingLeft: 88,
            paddingRight: 88,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: 92,
            }}
          >
            <img
              src={logoSrc}
              alt="JDA KIMYO"
              width={252}
              height={90}
              style={{
                width: 252,
                height: 90,
                objectFit: 'contain',
              }}
            />
          </div>

          {/* Kicker (Times New Roman) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontFamily: 'Times New Roman',
              fontSize: 24,
              letterSpacing: 5,
              color: kickerRang,
              marginBottom: 24,
            }}
          >
            {kickerOyn}
          </div>

          {/* Sarlavha (Arial Black) */}
          <div
            style={{
              display: 'flex',
              fontFamily: 'Arial Black',
              fontWeight: 900,
              fontSize: 72,
              lineHeight: 1.02,
              letterSpacing: -1.5,
              color: '#ffffff',
              marginBottom: 40,
            }}
          >
            {d.sarlavha}
          </div>

          {/* Monumental Natija: Arial Black + Times New Roman Italic */}
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              marginBottom: 56,
            }}
          >
            <div
              style={{
                display: 'flex',
                fontFamily: 'Arial Black',
                fontWeight: 900,
                fontSize: sonOlcham,
                lineHeight: 0.92,
                letterSpacing: -5,
                color: '#ffffff',
              }}
            >
              {d.kattaSon}
            </div>
            <div
              style={{
                display: 'flex',
                fontFamily: 'Times New Roman',
                fontStyle: 'italic',
                fontSize: 64,
                color: '#a7b3c2',
                marginLeft: 26,
              }}
            >
              {birlikMatn}
            </div>
          </div>

          {/* Ingichka gorizontal ajratgich */}
          <div
            style={{
              display: 'flex',
              width: '100%',
              height: 1,
              backgroundColor: 'rgba(255, 255, 255, 0.18)',
              marginBottom: 38,
            }}
          />

          {/* 3 ustunli qutisiz minimalistik statistika */}
          <div
            style={{
              display: 'flex',
              width: '100%',
              alignItems: 'stretch',
              marginBottom: 44,
            }}
          >
            {d.statlar.map((st, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  flex: 1,
                  flexDirection: 'column',
                  paddingLeft: idx === 0 ? 0 : 28,
                  paddingRight: 16,
                  borderLeft: idx === 0 ? 'none' : '1px solid rgba(255, 255, 255, 0.16)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    fontFamily: 'Arial Black',
                    fontWeight: 900,
                    fontSize: String(st.qiymat || '').length >= 8 ? 34 : 42,
                    color: '#f8fafc',
                    lineHeight: 1.05,
                    marginBottom: 10,
                  }}
                >
                  {st.qiymat}
                </div>
                <div
                  style={{
                    display: 'flex',
                    fontFamily: 'Times New Roman',
                    fontSize: 24,
                    color: '#8b95a5',
                  }}
                >
                  {st.yorliq}
                </div>
              </div>
            ))}
          </div>

          {/* O‘yinchi imzosi (Times New Roman Italic) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 14,
            }}
          >
            <div
              style={{
                display: 'flex',
                fontFamily: 'Times New Roman',
                fontStyle: 'italic',
                fontSize: 36,
                color: '#e2e8f0',
              }}
            >
              {d.ism}
            </div>
            <div
              style={{
                display: 'flex',
                fontFamily: 'Times New Roman',
                fontSize: 24,
                color: '#9ca3af',
              }}
            >
              {`·  ${d.ligaNomi} ligasi`}
            </div>
          </div>
        </div>

        {/* Eng pastki editorial izoh (kolbalar ostida, safe-area) */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
            paddingBottom: 92,
            paddingLeft: 64,
            paddingRight: 64,
            fontFamily: 'Times New Roman',
            fontSize: 26,
            color: '#cbd5e1',
            letterSpacing: 0.6,
          }}
        >
          {`Kimyo o‘yinlari va bellashuvlar  ·  @${bot}`}
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      fonts: [
        { name: 'Arial Black', data: ariblk, weight: 900, style: 'normal' },
        { name: 'Times New Roman', data: times, weight: 400, style: 'normal' },
        { name: 'Times New Roman', data: timesItalic, weight: 400, style: 'italic' },
      ],
      headers: {
        ...TG_API_HEADERS,
        'Cache-Control': 'public, max-age=3600, immutable',
      },
    },
  )
}

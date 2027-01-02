// app/api/video/track/route.js
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '../../auth/[...nextauth]/route'
import { completeMission } from '@/lib/missions'
import { trackActivity } from '@/lib/streak'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { doskaBloklaJavob } from '@/lib/doska-himoya'

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const doskaXato = doskaBloklaJavob(session)
    if (doskaXato) return doskaXato

    const cheklov = await tezlikOshdimiDb(`video_track:${session.user.id}`, [
      { soni: 12, oynaMs: 60 * 1000, xabar: 'Video qayd so‘rovlari juda tez yuborildi' },
    ]).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429 })
    }

    const { videoId, watchTime } = await request.json().catch(() => ({}))

    // Validatsiya
    if (!videoId || typeof videoId !== 'string') {
      return NextResponse.json(
        { error: 'Video ID kerak' },
        { status: 400 }
      )
    }

    // Video ko'rilgan deb hisoblash uchun minimal vaqt (30 soniya, qat'iy raqam tekshiruvi)
    const MIN_WATCH_TIME = 30
    const watchTimeNum = typeof watchTime === 'number' ? watchTime : Number(watchTime)
    if (!Number.isFinite(watchTimeNum) || watchTimeNum < MIN_WATCH_TIME) {
      return NextResponse.json(
        {
          success: false,
          message: `Video kamida ${MIN_WATCH_TIME} soniya ko'rilishi kerak`,
        },
        { status: 400 }
      )
    }

    // Faoliyat grafigi uchun qayd (missiyadan alohida — video missiyasi
    // olib tashlangan bo'lsa ham ko'rilgan video grafikda ko'rinadi)
    await trackActivity(session.user.id, 'video')

    // 🆕 MISSIYANI AVTOMATIK BAJARISH
    const missionResult = await completeMission(session.user.id, 'video')
    
    if (missionResult.success) {
      console.log(`[Video] Mission completed for user ${session.user.id}:`, missionResult.message)
    }

    // Bu yerda video statistikasini saqlash mumkin (ixtiyoriy)
    // Masalan: qaysi videoni qancha vaqt ko'rganini saqlash

    return NextResponse.json({
      success: true,
      message: 'Video kuzatildi',
      missionResult
    })

  } catch (error) {
    console.error('[Video Track Error]:', error)
    return NextResponse.json(
      { error: 'Video kuzatishda server xatosi yuz berdi' },
      { status: 500 }
    )
  }
}
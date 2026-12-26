// app/api/sertifikat/[certId]/pdf/route.js
//
// OCHIQ endpoint: har qanday sertifikat (MS sinov, Hamkorlik, Klassik) uchun
// serverda vektorli PDF yaratib beradi.
// Bekor qilingan yoki muddati tugagan sertifikatlar ham hujjat ichida tegishli
// tamg'a ("BEKOR QILINGAN" / "MUDDATI TUGAGAN") bilan qaytariladi — xuddi
// brauzerdagi yuklab olish va tekshiruv sahifasi bilan bir xil qoida.

import { NextResponse } from 'next/server'
import { sertifikatniTekshir } from '@/lib/sertifikat'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { soravchiIp } from '@/lib/ip-cheklov'
import {
  generatsiyaSertifikatPDFBaytlar,
  sertifikatFaylNomi,
} from '@/lib/sertifikat-pdf-universal'

const CERT_PDF_TEZLIK = [
  { soni: 20, oynaMs: 60_000, xabar: 'Juda ko‘p PDF so‘rovi — biroz kuting.' },
]

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request, { params }) {
  try {
    const ip = soravchiIp(request) || 'noma_lum'
    const cheklov = await tezlikOshdimiDb(`cert_pdf:${ip}`, CERT_PDF_TEZLIK).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429 })
    }

    const { certId } = await params
    if (!certId) {
      return NextResponse.json({ error: 'Sertifikat raqami kerak' }, { status: 400 })
    }

    const natija = await sertifikatniTekshir(certId)
    if (!natija?.certificate) {
      return NextResponse.json(
        { error: 'Bunday raqamli sertifikat topilmadi' },
        { status: 404 }
      )
    }

    const pdfBaytlar = await generatsiyaSertifikatPDFBaytlar(natija.certificate)
    const faylNomi = sertifikatFaylNomi(natija.certificate.certId)
    const inline = new URL(request.url).searchParams.get('inline') === '1'

    return new Response(Buffer.from(pdfBaytlar), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${faylNomi}"`,
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('[Sertifikat PDF GET]', error)
    return NextResponse.json(
      { error: 'Sertifikat PDF yaratishda xatolik' },
      { status: 500 }
    )
  }
}

// app/api/ilova/kurs/tolov/webhook/route.js
// YaTT ochilgach Payme (JSON-RPC) / Click (form-urlencoded yoki JSON) kalitlari qo'yilishi bilan avtomatik ishlaydigan tayyor adapter.
import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { tolovniQarorQil } from '@/lib/ilova-tolov'
import { vaqtBoyichaTeng } from '@/lib/xavfsiz'

export const dynamic = 'force-dynamic'

async function payloadOqi(request) {
  const ct = (request.headers.get('content-type') || '').toLowerCase()
  const raw = await request.text().catch(() => '')
  if (!raw) return {}
  if (ct.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw).entries())
  }
  try {
    return JSON.parse(raw)
  } catch {
    return Object.fromEntries(new URLSearchParams(raw).entries())
  }
}

export async function POST(request) {
  const paymeKey = process.env.PAYME_MERCHANT_KEY || ''
  const clickKey = process.env.CLICK_SECRET_KEY || ''

  if (!paymeKey && !clickKey) {
    return NextResponse.json(
      { ok: false, error: 'Payme/Click kalitlari hali ulanmagan (karta + chek rejimi faol).' },
      { status: 503 },
    )
  }

  try {
    const authHeader = request.headers.get('authorization') || ''
    const body = await payloadOqi(request)

    // Payme Merchant JSON-RPC (Basic Paycom:<KEY>)
    if (paymeKey && (authHeader.startsWith('Basic ') || body.method)) {
      const decoded = authHeader.startsWith('Basic ')
        ? Buffer.from(authHeader.slice(6), 'base64').toString('utf8')
        : ''
      const parol = decoded.split(':')[1] || ''
      const rpcId = body.id ?? null
      if (!vaqtBoyichaTeng(parol, paymeKey)) {
        return NextResponse.json({ id: rpcId, error: { code: -32504, message: 'Ruxsat yo‘q' } })
      }
      const orderId = String(body.params?.account?.order_id || '').trim()
      const tolov = orderId
        ? await prisma.tolov.findUnique({ where: { tranzaksiyaId: orderId }, select: { id: true, noyobSumma: true, holat: true } })
        : null
      if (!tolov && ['CheckPerformTransaction', 'CreateTransaction', 'PerformTransaction'].includes(body.method)) {
        return NextResponse.json({ id: rpcId, error: { code: -31050, message: 'Buyurtma topilmadi' } })
      }
      if (tolov && body.params?.amount != null && Math.round(Number(body.params.amount)) !== tolov.noyobSumma * 100) {
        return NextResponse.json({ id: rpcId, error: { code: -31001, message: 'Noto‘g‘ri summa' } })
      }
      if (body.method === 'PerformTransaction' && tolov) {
        if (tolov.holat !== 'tasdiqlandi') {
          await tolovniQarorQil({
            tolovId: tolov.id,
            adminRole: 'superadmin',
            qaror: 'tasdiqlash',
            izoh: `Payme #${body.params?.id || ''}`,
          })
        }
        return NextResponse.json({ id: rpcId, result: { transaction: tolov.id, perform_time: Date.now(), state: 2 } })
      }
      if (body.method === 'CreateTransaction' && tolov) {
        return NextResponse.json({ id: rpcId, result: { create_time: Date.now(), transaction: tolov.id, state: 1 } })
      }
      return NextResponse.json({ id: rpcId, result: { allow: true } })
    }

    // Click SHOP-API (Prepare action=0 / Complete action=1, MD5)
    if (clickKey && body.click_trans_id && body.merchant_trans_id) {
      const signRaw = `${body.click_trans_id}${body.service_id}${clickKey}${body.merchant_trans_id}${body.amount}${body.action}${body.sign_time}`
      const kutilgan = createHash('md5').update(signRaw).digest('hex')
      if (!vaqtBoyichaTeng(String(body.sign_string || ''), kutilgan)) {
        return NextResponse.json({ error: -1, error_note: 'SIGN CHECK FAILED' })
      }
      const tolov = await prisma.tolov.findUnique({
        where: { tranzaksiyaId: String(body.merchant_trans_id) },
        select: { id: true, noyobSumma: true, holat: true },
      })
      if (!tolov) {
        return NextResponse.json({ error: -5, error_note: 'User/Order not found' })
      }
      if (body.amount != null && Math.round(Number(body.amount)) !== tolov.noyobSumma) {
        return NextResponse.json({ error: -2, error_note: 'Incorrect parameter amount' })
      }
      if (Number(body.action) === 1 && Number(body.error) === 0 && tolov.holat !== 'tasdiqlandi') {
        await tolovniQarorQil({
          tolovId: tolov.id,
          adminRole: 'superadmin',
          qaror: 'tasdiqlash',
          izoh: `Click #${body.click_trans_id}`,
        })
      }
      return NextResponse.json({
        click_trans_id: body.click_trans_id,
        merchant_trans_id: body.merchant_trans_id,
        merchant_prepare_id: tolov.id,
        error: 0,
        error_note: 'Success',
      })
    }

    return NextResponse.json({ ok: false, error: 'Noto‘g‘ri webhook so‘rovi' }, { status: 400 })
  } catch (e) {
    console.error('[tolov webhook]', e)
    return NextResponse.json({ ok: false, error: 'Server xatosi' }, { status: 500 })
  }
}

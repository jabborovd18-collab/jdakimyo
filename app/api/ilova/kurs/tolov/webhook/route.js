// app/api/ilova/kurs/tolov/webhook/route.js
// Payme Merchant JSON-RPC (6 metod) va Click SHOP-API (Prepare/Complete) rasmiy adapteri.
import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { tolovniBekorQil, tolovniQarorQil } from '@/lib/ilova-tolov'
import { BEPUL_YOPILGAN_XABARLAR, ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { vaqtBoyichaTeng } from '@/lib/xavfsiz'

export const dynamic = 'force-dynamic'

const PAYME_TIMEOUT_MS = 12 * 60 * 60 * 1000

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

function basicAuthPaymeTekshir(authHeader, paymeKey) {
  if (!authHeader.startsWith('Basic ')) return false
  let decoded = ''
  try {
    decoded = Buffer.from(authHeader.slice(6).trim(), 'base64').toString('utf8')
  } catch {
    return false
  }
  const colonIdx = decoded.indexOf(':')
  if (colonIdx <= 0) return false
  const login = decoded.slice(0, colonIdx)
  const parol = decoded.slice(colonIdx + 1)
  return login === 'Paycom' && vaqtBoyichaTeng(parol, paymeKey)
}

function paymeStateOf(tolov) {
  if (tolov.tashqiHolat != null) return Number(tolov.tashqiHolat)
  if (tolov.holat === 'tasdiqlandi') return 2
  if (tolov.holat === 'bekor' || tolov.holat === 'rad_etildi') return -1
  return 1
}

function paymeErr(rpcId, code, message, data = undefined) {
  return NextResponse.json({
    id: rpcId ?? null,
    error: { code, message, ...(data !== undefined ? { data } : {}) },
  })
}

function paymeTashqiId(txId) {
  return `payme:${txId}`
}

async function paymeTolovTop(txId) {
  const pref = paymeTashqiId(txId)
  return (
    (await prisma.tolov.findUnique({ where: { tashqiTranzaksiyaId: pref } })) ||
    (await prisma.tolov.findUnique({ where: { tashqiTranzaksiyaId: txId } }))
  )
}

function xavfsizVaqtBigInt(raw, fallback = Date.now()) {
  const n = Number(raw)
  if (Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER) {
    return BigInt(Math.trunc(n))
  }
  return BigInt(Math.trunc(fallback))
}

function paymeSummaMosmi(rawAmount, tolovSumma) {
  const n = Number(rawAmount)
  return Number.isSafeInteger(n) && n > 0 && n === tolovSumma * 100
}

function clickSummaMosmi(rawAmount, tolovSumma) {
  if (rawAmount == null || String(rawAmount).trim() === '') return false
  const n = Number(rawAmount)
  return Number.isFinite(n) && n > 0 && n === tolovSumma
}

async function paymeBoshqar({ authHeader, body, paymeKey }) {
  const rpcId = body.id ?? null
  if (!basicAuthPaymeTekshir(authHeader, paymeKey)) {
    return paymeErr(rpcId, -32504, 'Ruxsat yo‘q')
  }

  const method = String(body.method || '')
  const params = body.params && typeof body.params === 'object' ? body.params : {}

  if (method === 'CheckPerformTransaction') {
    const orderId = String(params.account?.order_id || '').trim()
    if (!orderId) return paymeErr(rpcId, -31050, 'Buyurtma topilmadi', 'order_id')

    const tolov = await prisma.tolov.findUnique({ where: { tranzaksiyaId: orderId } })
    if (!tolov) return paymeErr(rpcId, -31050, 'Buyurtma topilmadi', 'order_id')
    if (!paymeSummaMosmi(params.amount, tolov.noyobSumma)) {
      return paymeErr(rpcId, -31001, 'Noto‘g‘ri summa', 'amount')
    }
    if (tolov.holat !== 'kutilmoqda') {
      return paymeErr(rpcId, -31050, 'Buyurtma holati mos emas', 'order_id')
    }
    return NextResponse.json({ id: rpcId, result: { allow: true } })
  }

  if (method === 'CreateTransaction') {
    const txId = String(params.id || '').trim()
    const orderId = String(params.account?.order_id || '').trim()
    if (!txId || !orderId) return paymeErr(rpcId, -31050, 'Buyurtma topilmadi', 'order_id')

    // Idempotentlik: shu txId avval yaratilgan bo'lsa o'zini qaytaramiz
    const mavjudTx = await paymeTolovTop(txId)
    if (mavjudTx) {
      const state = paymeStateOf(mavjudTx)
      if (state !== 1) return paymeErr(rpcId, -31008, 'Tranzaksiya holati mos emas')
      const yaratilgan = Number(mavjudTx.yaratilganMs || Date.now())
      if (Date.now() - yaratilgan > PAYME_TIMEOUT_MS) {
        await tolovniBekorQil({ tolovId: mavjudTx.id, izoh: 'Payme muddati tugadi', tashqiHolat: -1, bekorSabab: 4 })
        return paymeErr(rpcId, -31008, 'Tranzaksiya muddati tugadi')
      }
      return NextResponse.json({
        id: rpcId,
        result: { create_time: yaratilgan, transaction: mavjudTx.id, state: 1 },
      })
    }

    const tolov = await prisma.tolov.findUnique({ where: { tranzaksiyaId: orderId } })
    if (!tolov) return paymeErr(rpcId, -31050, 'Buyurtma topilmadi', 'order_id')
    if (!paymeSummaMosmi(params.amount, tolov.noyobSumma)) {
      return paymeErr(rpcId, -31001, 'Noto‘g‘ri summa', 'amount')
    }
    const pref = paymeTashqiId(txId)
    if (tolov.holat !== 'kutilmoqda' || (tolov.tashqiTranzaksiyaId && tolov.tashqiTranzaksiyaId !== pref && tolov.tashqiTranzaksiyaId !== txId)) {
      return paymeErr(rpcId, -31050, 'Buyurtma band yoki yopilgan', 'order_id')
    }

    const yaratilganMs = xavfsizVaqtBigInt(params.time, Date.now())
    if (typeof prisma.tolov.updateMany === 'function') {
      let band
      try {
        band = await prisma.tolov.updateMany({
          where: {
            id: tolov.id,
            holat: 'kutilmoqda',
            OR: [{ tashqiTranzaksiyaId: null }, { tashqiTranzaksiyaId: pref }, { tashqiTranzaksiyaId: txId }],
          },
          data: {
            manba: 'payme',
            tashqiTranzaksiyaId: pref,
            tashqiHolat: 1,
            yaratilganMs,
          },
        })
      } catch (err) {
        if (err?.code === 'P2002') {
          return paymeErr(rpcId, -31050, 'Tranzaksiya boshqa buyurtmaga bog‘langan', 'order_id')
        }
        throw err
      }
      if (band.count !== 1) {
        return paymeErr(rpcId, -31050, 'Buyurtma band yoki yopilgan', 'order_id')
      }
      return NextResponse.json({
        id: rpcId,
        result: {
          create_time: Number(yaratilganMs),
          transaction: tolov.id,
          state: 1,
        },
      })
    }
    const yangilangan = await prisma.tolov.update({
      where: { id: tolov.id },
      data: {
        manba: 'payme',
        tashqiTranzaksiyaId: pref,
        tashqiHolat: 1,
        yaratilganMs,
      },
    })

    return NextResponse.json({
      id: rpcId,
      result: {
        create_time: Number(yangilangan.yaratilganMs || yaratilganMs),
        transaction: tolov.id,
        state: 1,
      },
    })
  }

  if (method === 'PerformTransaction') {
    const txId = String(params.id || '').trim()
    if (!txId) return paymeErr(rpcId, -31003, 'Tranzaksiya topilmadi')
    const tolov = await paymeTolovTop(txId)
    if (!tolov) return paymeErr(rpcId, -31003, 'Tranzaksiya topilmadi')

    const state = paymeStateOf(tolov)
    if (state === 2 && tolov.holat === 'tasdiqlandi') {
      return NextResponse.json({
        id: rpcId,
        result: {
          transaction: tolov.id,
          perform_time: Number(tolov.bajarilganMs || Date.now()),
          state: 2,
        },
      })
    }
    if (state !== 1 || tolov.holat !== 'kutilmoqda') {
      return paymeErr(rpcId, -31008, 'Tranzaksiya bajarib bo‘lmaydigan holatda')
    }

    const yaratilgan = Number(tolov.yaratilganMs || Date.now())
    if (Date.now() - yaratilgan > PAYME_TIMEOUT_MS) {
      await tolovniBekorQil({ tolovId: tolov.id, izoh: 'Payme muddati tugadi', tashqiHolat: -1, bekorSabab: 4 })
      return paymeErr(rpcId, -31008, 'Tranzaksiya muddati tugadi')
    }

    const bajarilganMs = BigInt(Date.now())
    const qaror = await tolovniQarorQil({
      tolovId: tolov.id,
      adminRole: 'superadmin',
      qaror: 'tasdiqlash',
      izoh: `Payme #${txId}`,
      manbaOverride: 'payme',
      tashqiHolat: 2,
      bajarilganMs,
    })
    if (!qaror?.ok) {
      const qayta = await paymeTolovTop(txId)
      if (qayta && qayta.holat === 'tasdiqlandi' && paymeStateOf(qayta) === 2) {
        return NextResponse.json({
          id: rpcId,
          result: {
            transaction: qayta.id,
            perform_time: Number(qayta.bajarilganMs || Date.now()),
            state: 2,
          },
        })
      }
      return paymeErr(rpcId, -31008, qaror?.xato || 'To‘lovni tasdiqlab bo‘lmadi')
    }

    return NextResponse.json({
      id: rpcId,
      result: { transaction: tolov.id, perform_time: Number(bajarilganMs), state: 2 },
    })
  }

  if (method === 'CheckTransaction') {
    const txId = String(params.id || '').trim()
    if (!txId) return paymeErr(rpcId, -31003, 'Tranzaksiya topilmadi')
    const tolov = await paymeTolovTop(txId)
    if (!tolov) return paymeErr(rpcId, -31003, 'Tranzaksiya topilmadi')

    return NextResponse.json({
      id: rpcId,
      result: {
        create_time: Number(tolov.yaratilganMs || 0),
        perform_time: Number(tolov.bajarilganMs || 0),
        cancel_time: Number(tolov.bekorMs || 0),
        transaction: tolov.id,
        state: paymeStateOf(tolov),
        reason: tolov.bekorSabab ?? null,
      },
    })
  }

  if (method === 'CancelTransaction') {
    const txId = String(params.id || '').trim()
    if (!txId) return paymeErr(rpcId, -31003, 'Tranzaksiya topilmadi')
    const tolov = await paymeTolovTop(txId)
    if (!tolov) return paymeErr(rpcId, -31003, 'Tranzaksiya topilmadi')

    const joriyHolat = paymeStateOf(tolov)
    if (joriyHolat < 0) {
      return NextResponse.json({
        id: rpcId,
        result: {
          transaction: tolov.id,
          cancel_time: Number(tolov.bekorMs || Date.now()),
          state: joriyHolat,
        },
      })
    }

    const yangiTashqiHolat = joriyHolat === 2 ? -2 : -1
    const bekorSabab = Number.isInteger(Number(params.reason)) ? Number(params.reason) : null
    const bekor = await tolovniBekorQil({
      tolovId: tolov.id,
      izoh: `Payme bekor #${txId}`,
      tashqiHolat: yangiTashqiHolat,
      bekorSabab,
    })
    return NextResponse.json({
      id: rpcId,
      result: {
        transaction: tolov.id,
        cancel_time: Number(bekor?.tolov?.bekorMs || Date.now()),
        state: yangiTashqiHolat,
      },
    })
  }

  if (method === 'GetStatement') {
    const fromMs = xavfsizVaqtBigInt(params.from, 0)
    const toMs = xavfsizVaqtBigInt(params.to, Date.now())
    const royxat = await prisma.tolov.findMany({
      where: {
        manba: 'payme',
        tashqiTranzaksiyaId: { not: null },
        yaratilganMs: { gte: fromMs, lte: toMs },
      },
      orderBy: { yaratilganMs: 'asc' },
      take: 500,
    })
    return NextResponse.json({
      id: rpcId,
      result: {
        transactions: royxat.map((t) => ({
          id: String(t.tashqiTranzaksiyaId || '').replace(/^payme:/, ''),
          time: Number(t.yaratilganMs || 0),
          amount: t.noyobSumma * 100,
          account: { order_id: t.tranzaksiyaId },
          create_time: Number(t.yaratilganMs || 0),
          perform_time: Number(t.bajarilganMs || 0),
          cancel_time: Number(t.bekorMs || 0),
          transaction: t.id,
          state: paymeStateOf(t),
          reason: t.bekorSabab ?? null,
        })),
      },
    })
  }

  return paymeErr(rpcId, -32601, `Noma’lum metod: ${method}`)
}

async function clickBoshqar({ body, clickKey }) {
  const kutilganServiceId = String(process.env.CLICK_SERVICE_ID || '').trim()
  if (!kutilganServiceId) {
    return NextResponse.json({ error: -8, error_note: 'Click service_id not configured' })
  }
  if (String(body.service_id ?? '').trim() !== kutilganServiceId) {
    return NextResponse.json({ error: -5, error_note: 'Invalid service_id' })
  }
  const action = Number(body.action)
  if (action !== 0 && action !== 1) {
    return NextResponse.json({ error: -3, error_note: 'Action not found' })
  }
  const preparePart = action === 1 ? String(body.merchant_prepare_id ?? '') : ''
  const signRaw = `${body.click_trans_id}${body.service_id}${clickKey}${body.merchant_trans_id}${preparePart}${body.amount}${body.action}${body.sign_time}`
  const kutilgan = createHash('md5').update(signRaw).digest('hex')
  if (!vaqtBoyichaTeng(String(body.sign_string || '').toLowerCase(), kutilgan.toLowerCase())) {
    return NextResponse.json({ error: -1, error_note: 'SIGN CHECK FAILED' })
  }

  const tolov = await prisma.tolov.findUnique({
    where: { tranzaksiyaId: String(body.merchant_trans_id) },
  })
  if (!tolov) {
    return NextResponse.json({ error: -5, error_note: 'User/Order not found' })
  }
  if (!clickSummaMosmi(body.amount, tolov.noyobSumma)) {
    return NextResponse.json({ error: -2, error_note: 'Incorrect parameter amount' })
  }

  if (tolov.tashqiTranzaksiyaId && !String(tolov.tashqiTranzaksiyaId).startsWith('click:')) {
    return NextResponse.json({ error: -9, error_note: 'Transaction belongs to another provider' })
  }

  if (tolov.holat === 'bekor' || tolov.holat === 'rad_etildi') {
    return NextResponse.json({ error: -9, error_note: 'Transaction cancelled' })
  }

  const clickPrepareNum = Number.isInteger(Number(tolov.clickPrepareId)) ? Number(tolov.clickPrepareId) : tolov.id
  const reqPrep = String(body.merchant_prepare_id ?? '').trim()
  const prepMos =
    tolov.clickPrepareId != null
      ? reqPrep === String(tolov.clickPrepareId)
      : reqPrep === tolov.id
  const errCode = Number(body.error || 0)
  if (errCode < 0) {
    if (action === 0) {
      return NextResponse.json({
        click_trans_id: body.click_trans_id,
        merchant_trans_id: body.merchant_trans_id,
        merchant_prepare_id: clickPrepareNum,
        error: -9,
        error_note: 'Transaction cancelled',
      })
    }
    if (!prepMos) {
      return NextResponse.json({ error: -6, error_note: 'Transaction does not exist' })
    }
    await tolovniBekorQil({ tolovId: tolov.id, izoh: `Click bekor #${body.click_trans_id} (${errCode})` })
    return NextResponse.json({
      click_trans_id: body.click_trans_id,
      merchant_trans_id: body.merchant_trans_id,
      merchant_confirm_id: clickPrepareNum,
      error: -9,
      error_note: 'Transaction cancelled',
    })
  }

  if (action === 0) {
    if (tolov.holat === 'tasdiqlandi') {
      return NextResponse.json({ error: -4, error_note: 'Already paid' })
    }
    return NextResponse.json({
      click_trans_id: body.click_trans_id,
      merchant_trans_id: body.merchant_trans_id,
      merchant_prepare_id: clickPrepareNum,
      error: 0,
      error_note: 'Success',
    })
  }

  if (action === 1) {
    if (!prepMos) {
      return NextResponse.json({ error: -6, error_note: 'Transaction does not exist' })
    }
    if (tolov.holat === 'tasdiqlandi') {
      return NextResponse.json({ error: -4, error_note: 'Already paid' })
    }
    const qaror = await tolovniQarorQil({
      tolovId: tolov.id,
      adminRole: 'superadmin',
      qaror: 'tasdiqlash',
      izoh: `Click #${body.click_trans_id}`,
      manbaOverride: 'click',
      tashqiTranzaksiyaId: `click:${body.click_trans_id}`,
      tashqiHolat: 2,
      bajarilganMs: BigInt(Date.now()),
    })
    if (!qaror?.ok) {
      if (qaror?.allaqachon && qaror?.holat === 'tasdiqlandi') {
        return NextResponse.json({ error: -4, error_note: 'Already paid' })
      }
      const songgi = await prisma.tolov
        .findUnique({ where: { id: tolov.id }, select: { holat: true } })
        .catch(() => null)
      if (songgi?.holat === 'tasdiqlandi') {
        return NextResponse.json({ error: -4, error_note: 'Already paid' })
      }
      return NextResponse.json({ error: -8, error_note: 'Error in request from click' })
    }
    return NextResponse.json({
      click_trans_id: body.click_trans_id,
      merchant_trans_id: body.merchant_trans_id,
      merchant_confirm_id: clickPrepareNum,
      error: 0,
      error_note: 'Success',
    })
  }

  return NextResponse.json({ error: -3, error_note: 'Action not found' })
}

export async function POST(request) {
  // Nega 1-bosqich to'sig'i: pullik kurslar yopiq paytda eski buyurtma bo'yicha kelgan
  // Payme/Click webhook tasodifan KursAzolik ochib, "Kursingiz ochildi" xabarini yubormasin.
  if (ilovaFaqatBepulBosqichmi()) {
    return NextResponse.json(
      { ok: false, error: BEPUL_YOPILGAN_XABARLAR.tolov, sabab: 'bepul_bosqich' },
      { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }

  const paymeKey = process.env.PAYME_MERCHANT_KEY || ''
  const clickKey = process.env.CLICK_SECRET_KEY || ''

  if (!paymeKey && !clickKey) {
    return NextResponse.json(
      { ok: false, error: 'Payme/Click kalitlari hali ulanmagan (karta + chek rejimi faol).' },
      { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }

  try {
    const authHeader = request.headers.get('authorization') || ''
    const body = await payloadOqi(request)

    if (paymeKey && (authHeader.startsWith('Basic ') || body.method)) {
      return paymeBoshqar({ authHeader, body, paymeKey })
    }

    if (clickKey && body.click_trans_id && body.merchant_trans_id) {
      return clickBoshqar({ body, clickKey })
    }

    return NextResponse.json(
      { ok: false, error: 'Noto‘g‘ri webhook so‘rovi' },
      { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[tolov webhook]', e)
    return NextResponse.json(
      { ok: false, error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}

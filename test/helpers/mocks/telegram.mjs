// test/helpers/mocks/telegram.mjs
import { mockState } from './state.mjs'

export function telegramSozlanganmi() {
  return Boolean(mockState.telegramConfigured)
}

export function tgHimoyala(matn) {
  return String(matn ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function ulanishOlikmi(natija) {
  return Number(natija?.error_code) === 403 || Number(natija?.error_code) === 400
}

export const TUGMALAR = {}
export const BOT_TUGMALARI = {}
export const CHEGARA = {}

export async function telegramYubor(chatId, matn, qoshimcha = {}) {
  mockState.sentTelegram.push({ turi: 'xabar', chatId, matn, qoshimcha })
  return { ok: true, result: { message_id: 1 } }
}

export async function telegramRasmYubor(chatId, rasmUrl, izoh, qoshimcha = {}) {
  mockState.sentTelegram.push({ turi: 'rasm', chatId, rasmUrl, izoh, qoshimcha })
  return { ok: true, result: { message_id: 1 } }
}

export async function tugmalarBilanYubor(chatId, matn, qatorlar) {
  mockState.sentTelegram.push({ turi: 'tugma', chatId, matn, qatorlar })
  return { ok: true, result: { message_id: 1 } }
}

export async function telegramOchir() { return { ok: true } }
export async function telegramHujjatYubor() { return { ok: true } }
export async function tugmaJavobi() { return { ok: true } }
export async function xabarniTahrirla() { return { ok: true } }
export function sarlavhaBelgisi(_icon, sarlavha) { return sarlavha }
export function aiKlaviatura() { return {} }
export function doimiyKlaviatura() { return {} }
export async function menyuTugmasiQoy() { return { ok: true } }
export async function buyruqlarniQoy() { return { ok: true } }
export async function tavsifQoy() { return { ok: true } }
export async function webhookQoy() { return { ok: true } }
export async function nusxaYubor() { return { ok: true } }
export async function guruhAzolari() { return { ok: true, result: [] } }
export async function webhookHolati() { return { ok: true } }

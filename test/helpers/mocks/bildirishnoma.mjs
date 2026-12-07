// test/helpers/mocks/bildirishnoma.mjs
import { mockState } from './state.mjs'

export const TURLAR = {}

export async function xabarYubor(userId, xabar) {
  mockState.sentXabar.push({ userId, xabar })
  return { id: `xb-${mockState.sentXabar.length}` }
}

export async function xabarYuborKopga(userIdlar, xabar) {
  for (const userId of userIdlar || []) {
    mockState.sentXabar.push({ userId, xabar })
  }
  return { count: (userIdlar || []).length }
}

export async function createNotification(opts) {
  mockState.sentXabar.push(opts)
  return { id: `xb-${mockState.sentXabar.length}` }
}

export async function sanoqniOl() { return 0 }
export async function royxatniOl() { return [] }
export async function oqilganDebBelgila() { return { count: 0 } }

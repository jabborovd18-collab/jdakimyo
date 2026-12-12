// test/helpers/mocks/dns-promises.mjs
import { mockState } from './state.mjs'

export async function lookup(hostname, options = {}) {
  const host = String(hostname || '').toLowerCase()
  if (mockState.dnsFail) {
    const err = new Error(`getaddrinfo EAI_AGAIN ${host}`)
    err.code = 'EAI_AGAIN'
    throw err
  }
  const custom = mockState.dnsRecords?.[host]
  if (custom) {
    if (custom instanceof Error) throw custom
    const list = Array.isArray(custom) ? custom : [custom]
    return options?.all ? list : list[0]
  }
  const rec =
    host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')
      ? { address: '127.0.0.1', family: 4 }
      : { address: '93.184.216.34', family: 4 }
  return options?.all ? [rec] : rec
}

export async function resolve4(hostname) {
  const recs = await lookup(hostname, { all: true })
  return recs.filter((r) => r.family === 4).map((r) => r.address)
}

export async function resolve6(hostname) {
  const recs = await lookup(hostname, { all: true })
  return recs.filter((r) => r.family === 6).map((r) => r.address)
}

const dnsPromisesMock = { lookup, resolve4, resolve6 }
export default dnsPromisesMock

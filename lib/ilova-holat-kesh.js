// lib/ilova-holat-kesh.js
// /api/ilova/kurs/holat uchun global o'qish-only sozlama va bepul katalog keshi (Next.js 16 route.js dan ajratilgan).
const SOZLAMA_KESH_MS = 60_000
const KATALOG_KESH_MS = 45_000

let _sozlamaKesh = { vaqt: 0, qiymat: null, inFlight: null }
let _katalogKesh = { vaqt: 0, qiymat: null, inFlight: null }
let _sozlamaVersiya = 0
let _katalogVersiya = 0

export const holatKeshRuxsatmi = () => process.env.NODE_ENV === 'production'

export function ilovaSozlamaKeshTozala() {
  _sozlamaVersiya += 1
  _sozlamaKesh = { vaqt: 0, qiymat: null, inFlight: null }
}

export function ilovaKatalogKeshTozala() {
  _katalogVersiya += 1
  _katalogKesh = { vaqt: 0, qiymat: null, inFlight: null }
}

function muzlat(qiymat) {
  if (qiymat && typeof qiymat === 'object' && !Object.isFrozen(qiymat)) {
    return Object.freeze(qiymat)
  }
  return qiymat
}

export async function ilovaSozlamaKeshOl(yuklovchi) {
  if (!holatKeshRuxsatmi()) return yuklovchi()
  const hozir = Date.now()
  if (_sozlamaKesh.vaqt > 0 && hozir - _sozlamaKesh.vaqt < SOZLAMA_KESH_MS) {
    return _sozlamaKesh.qiymat
  }
  if (_sozlamaKesh.inFlight) return _sozlamaKesh.inFlight
  const v = _sozlamaVersiya
  const promise = Promise.resolve()
    .then(yuklovchi)
    .then((qiymat) => {
      const saqlangan = muzlat(qiymat)
      if (v === _sozlamaVersiya) {
        _sozlamaKesh = { vaqt: Date.now(), qiymat: saqlangan, inFlight: null }
      }
      return saqlangan
    })
    .catch((err) => {
      if (v === _sozlamaVersiya) {
        _sozlamaKesh.inFlight = null
      }
      throw err
    })
  _sozlamaKesh.inFlight = promise
  return promise
}

export async function ilovaKatalogKeshOl(yuklovchi) {
  if (!holatKeshRuxsatmi()) return yuklovchi()
  const hozir = Date.now()
  if (_katalogKesh.vaqt > 0 && _katalogKesh.qiymat && hozir - _katalogKesh.vaqt < KATALOG_KESH_MS) {
    return _katalogKesh.qiymat
  }
  if (_katalogKesh.inFlight) return _katalogKesh.inFlight
  const v = _katalogVersiya
  const promise = Promise.resolve()
    .then(yuklovchi)
    .then((qiymat) => {
      const saqlangan = muzlat(qiymat)
      if (v === _katalogVersiya) {
        _katalogKesh = { vaqt: Date.now(), qiymat: saqlangan, inFlight: null }
      }
      return saqlangan
    })
    .catch((err) => {
      if (v === _katalogVersiya) {
        _katalogKesh.inFlight = null
      }
      throw err
    })
  _katalogKesh.inFlight = promise
  return promise
}

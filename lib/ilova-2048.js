// lib/ilova-2048.js
// Elementlar 2048 ning deterministik matematik dvigateli va server-side replay verifikatori.
// Klient (arenaOyinlar.js) bilan 100% bir xil PRNG, ko'tarish (M2), Og balansi (M3) va
// qaytarish/aralashtirish qoidalari (M4) asosida ishlaydi.

export const ELEMENTLAR_SONI = 118
export const DOSKA_EN = 4
export const DOSKA_OLCHAMI = 16
export const MAX_UNDO_2048 = 3
export const MAX_YURISH_PAKETI = 250
// Har bir yurish uchun minimal insoniy o'rtacha vaqt (ms) — bot/skript tezligiga qarshi
// (45 ms/yurish = soniyasiga >22 barqaror yurish: botni to'xtatadi, tez klaviatura o'yinchisiga tegmaydi)
export const MIN_YURISH_VAQT_MS = 45
export const MIN_BOSHLASH_INTERVAL_MS = 1500
export const MAX_SAFE_BALL = 2_000_000_000

// ─── Deterministik 32-bit PRNG (Mulberry32 hash, stateless: seed + nonce) ───
export function prng2048(seed, nonce) {
  let t = (Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(((nonce | 0) + 1) >>> 0, 0x85ebca6b)) >>> 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function deterministikShuffle(arr, seed, baseNonce) {
  const out = arr.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(prng2048(seed, baseNonce + i) * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

// ─── Bosqich, maqsad va ball formulalari ───
export function z2048(n) {
  return ((n - 1) % ELEMENTLAR_SONI) + 1
}

export function target2048(k) {
  return Math.floor(k / 20) * ELEMENTLAR_SONI + Math.min(ELEMENTLAR_SONI, ((k % 20) + 1) * 6)
}

export function base2048(k) {
  return k ? target2048(k - 1) : 0
}

export function floorOf2048(k) {
  return Math.max(1, base2048(k) - 4)
}

// M3 tuzatish: 20-bosqich (Og = 118, gap = 4) da 4x pasayish bo'lmasligi uchun
// bosqich oynasi 10 ga normallanadi: Og birlashishi Fl dan yuqori ball beradi.
export function award2048(n, level) {
  const fl = floorOf2048(level)
  const shift = level > 0 ? Math.max(0, 10 - (target2048(level) - fl)) : 0
  const exp = Math.max(1, n - fl + 1 + shift)
  return (2 ** Math.min(12, exp)) * (level + 1)
}

// Bosqich oshganda tekin yuqori sakrash yo'q: faqat yangi quyi chegaradan past
// qolgan kataklargina quyi chegaraga (fl) ko'tariladi.
export function promoteTile2048(n, newLevel) {
  const fl = floorOf2048(newLevel)
  if (!n || n >= fl) return n
  return fl
}

// Qattiq balans: faqat quyi 2 element tushadi (base+1 va base+2 tekin tushmaydi).
export function spawnValue2048(state, r, advanced) {
  if (!state.level) return r < 0.88 ? 1 : 2
  const b = base2048(state.level)
  if (advanced) return Math.max(1, b - 1)
  return r < 0.85 ? Math.max(1, b - 1) : b
}

// Qadrli LP qoidasi (1 LP dan boshlab):
// - 1..19 bosqichlar (C..Fl): 1 LP
// - 20-bosqich (Og = 118, to'liq davra yakuni): stuck bo'lmasa 5 LP, stuck ishlagan bo'lsa 3 LP
// - Takroriy o'yinda (ilgari ochilgan bosqich) faqat stuckSoni === 0 bo'lsa LP beriladi
export function bosqichLpHisobla({ clearedLevel, stageStuck, ilkMarta }) {
  const ogBosqichmi = clearedLevel % 20 === 19
  if (!ilkMarta && stageStuck > 0) return 0
  if (ogBosqichmi) return stageStuck === 0 ? 5 : 3
  return 1
}

// ─── Qo'shnilik (8 yo'nalish, 4×4 doska) va holat yordamchilari ───
export function near2048(i, j) {
  return (
    i !== j &&
    Math.abs((i % DOSKA_EN) - (j % DOSKA_EN)) <= 1 &&
    Math.abs(Math.floor(i / DOSKA_EN) - Math.floor(j / DOSKA_EN)) <= 1
  )
}

export function mates2048(b, i) {
  const val = b[i]
  if (!val) return []
  const out = []
  for (let j = 0; j < DOSKA_OLCHAMI; j++) {
    if (b[j] === val && near2048(i, j)) out.push(j)
  }
  return out
}

/** Doskada kamida bitta yurish (bo'sh katak yoki qo'shni juft) qolganmi? */
export function canMove2048(b) {
  if (!Array.isArray(b) || b.length !== DOSKA_OLCHAMI) return false
  if (b.includes(0)) return true
  for (let i = 0; i < DOSKA_OLCHAMI; i++) {
    if (b[i] && mates2048(b, i).length > 0) return true
  }
  return false
}

export function boshlangichHolat2048(seed = 1) {
  const cleanSeed = (Number(seed) >>> 0) || 1
  return {
    v: 3,
    seed: cleanSeed,
    level: 0,
    goal: target2048(0),
    score: 0,
    b: Array.from({ length: DOSKA_OLCHAMI }, (_, i) => Number(i === 5 || i === 6)),
    mix: 0,
    mixUsed: 0,
    turn: 0,
    peak: 1,
    undoLeft: MAX_UNDO_2048,
    stageTurns: 0,
    stageStuck: 0,
    stuckTotal: 0,
    gameOver: false,
    prev: null,
  }
}

export function holatNusxa2048(s) {
  return {
    v: 3,
    seed: s.seed >>> 0,
    level: s.level,
    goal: s.goal,
    score: s.score,
    b: s.b.slice(),
    mix: 0,
    mixUsed: 0,
    turn: s.turn,
    peak: s.peak,
    undoLeft: Number.isInteger(s.undoLeft) ? Math.max(0, Math.min(MAX_UNDO_2048, s.undoLeft)) : MAX_UNDO_2048,
    stageTurns: s.stageTurns || 0,
    stageStuck: s.stageStuck || 0,
    stuckTotal: s.stuckTotal || 0,
    gameOver: Boolean(s.gameOver),
    prev: null,
  }
}

export function holatniTekshir2048(raw) {
  if (!raw || typeof raw !== 'object') return null
  const level = Number(raw.level)
  const score = Number(raw.score)
  const mix = Number(raw.mix ?? 0)
  const mixUsed = Number(raw.mixUsed ?? 0)
  const turn = Number(raw.turn)
  const peak = Number(raw.peak)
  const seed = (Number(raw.seed) >>> 0) || 1
  const undoLeft = raw.undoLeft === undefined ? MAX_UNDO_2048 : Number(raw.undoLeft)
  const stageTurns = Number(raw.stageTurns ?? 0)
  const stageStuck = Number(raw.stageStuck ?? 0)
  const stuckTotal = Number(raw.stuckTotal ?? 0)
  if (
    !Number.isSafeInteger(level) || level < 0 || level > 10000 ||
    !Number.isSafeInteger(score) || score < 0 || score > MAX_SAFE_BALL ||
    !Number.isInteger(mix) || mix < 0 || mix > 2 ||
    !Number.isInteger(mixUsed) || mixUsed < 0 || mixUsed > 1000000 ||
    !Number.isInteger(turn) || turn < 0 || turn > 10000000 ||
    !Number.isInteger(undoLeft) || undoLeft < 0 || undoLeft > MAX_UNDO_2048 ||
    !Number.isInteger(stageTurns) || stageTurns < 0 ||
    !Number.isInteger(stageStuck) || stageStuck < 0 ||
    !Number.isInteger(stuckTotal) || stuckTotal < 0 ||
    !Array.isArray(raw.b) || raw.b.length !== DOSKA_OLCHAMI
  ) {
    return null
  }
  const goal = target2048(level)
  if (raw.goal !== goal) return null
  const b = raw.b.map((x) => Number(x))
  if (!b.every((n) => Number.isInteger(n) && n >= 0 && n < goal)) return null
  if (!b.some(Boolean)) return null
  if (peak !== Math.max(...b)) return null
  const gameOver = Boolean(raw.gameOver) || !canMove2048(b)
  let prev = null
  if (!gameOver && raw.prev && typeof raw.prev === 'object') {
    const p = holatniTekshir2048({ ...raw.prev, prev: null })
    if (p) prev = p
  }
  return {
    v: 3,
    seed,
    level,
    goal,
    score,
    b,
    mix: 0,
    mixUsed: 0,
    turn,
    peak,
    undoLeft,
    stageTurns,
    stageStuck,
    stuckTotal,
    gameOver,
    prev,
  }
}

/** Klassik 2048: yurish qolmasa o'yin tugaydi (avtomatik katak o'chirish yo'q!) */
function yutqazishTekshir(s) {
  if (canMove2048(s.b)) return false
  s.gameOver = true
  s.prev = null
  return true
}

function afterStep(s, oldSnap) {
  const prevTurn = s.turn
  s.turn++
  s.stageTurns = (s.stageTurns || 0) + 1
  s.peak = Math.max(...s.b, s.peak)

  let clearedEvent = null
  const advanced = s.peak >= s.goal
  // Bosqich ochilganda qaytarish yopiladi: bir bosqichni undo qilib qayta LP olishning oldi olinadi
  s.prev = advanced ? null : oldSnap
  if (advanced) {
    const clearedLevel = s.level
    const achievedGoal = s.goal
    const stageTurns = s.stageTurns
    const stageStuck = s.stageStuck
    // Og (118) ochilganda yakuniy davra bonusi
    if (z2048(achievedGoal) === ELEMENTLAR_SONI) {
      s.score = Math.min(MAX_SAFE_BALL, s.score + 20000)
    }
    clearedEvent = {
      clearedLevel,
      bosqichRaqam: clearedLevel + 1,
      achievedElement: achievedGoal,
      achievedZ: z2048(achievedGoal),
      stageTurns,
      stageStuck,
      totalTurns: s.turn,
      score: s.score,
    }
    s.level++
    s.goal = target2048(s.level)
    s.mix = 0
    s.undoLeft = Math.min(MAX_UNDO_2048, (s.undoLeft ?? 0) + 1)
    s.stageTurns = 0
    s.stageStuck = 0
    s.b = s.b.map((n) => promoteTile2048(n, s.level))
  }

  const empty = []
  for (let i = 0; i < DOSKA_OLCHAMI; i++) if (!s.b[i]) empty.push(i)
  if (empty.length) {
    const pickIdx = Math.floor(prng2048(s.seed, prevTurn * 2) * empty.length)
    const cell = empty[pickIdx]
    const r = prng2048(s.seed, prevTurn * 2 + 1)
    s.b[cell] = spawnValue2048(s, r, advanced)
    s.peak = Math.max(s.peak, s.b[cell])
  }

  yutqazishTekshir(s)
  return clearedEvent
}

/**
 * Bitta foydalanuvchi amalini deterministik ijro etish.
 * Amallar:
 * - { t: 'm', d: 0|1|2|3 } -> surish (0=chap, 1=yuqori, 2=past, 3=o'ng)
 * - { t: 'p', j: 0..35, i: 0..35 } -> juftni bosib birlashtirish (+1 qadam zanjir)
 * - { t: 'u' } -> qaytarish (rewind) — faqat bitta oxirgi yurish (yutqazilganda yopiq)
 * Eslatma: Aralashtirish ('x') klassik qoidaga ko'ra butunlay olib tashlangan.
 */
export function amalQolla2048(state, action) {
  if (!action || typeof action !== 'object') return { ok: false, xato: 'Amal formati noto‘g‘ri' }
  if (state?.gameOver || !canMove2048(state?.b)) {
    return { ok: false, xato: 'O‘yin tugagan — yurish qolmadi', gameOver: true }
  }
  const s = { ...holatNusxa2048(state), prev: state.prev ? holatNusxa2048(state.prev) : null }

  if (action.t === 'm') {
    const dir = Number(action.d)
    if (!Number.isInteger(dir) || dir < 0 || dir > 3) return { ok: false, xato: 'Yo‘nalish noto‘g‘ri' }
    const oldSnap = holatNusxa2048(s)
    const beforeJoin = s.b.join()
    for (let r = 0; r < DOSKA_EN; r++) {
      const ix = Array.from({ length: DOSKA_EN }, (_, j) => (dir === 0 || dir === 3 ? r * DOSKA_EN + j : j * DOSKA_EN + r))
      if (dir > 1) ix.reverse()
      const q = ix.filter((i) => s.b[i])
      const out = []
      for (let k = 0; k < q.length; k++) {
        let n = s.b[q[k]]
        if (n === s.b[q[k + 1]]) {
          k++
          s.score = Math.min(MAX_SAFE_BALL, s.score + award2048(n, s.level))
          n++
        }
        out.push(n)
      }
      ix.forEach((i, j) => {
        s.b[i] = out[j] || 0
      })
    }
    if (s.b.join() === beforeJoin) {
      return { ok: true, changed: false, state: s, cleared: null }
    }
    const cleared = afterStep(s, oldSnap)
    return { ok: true, changed: true, state: s, cleared }
  }

  if (action.t === 'p') {
    const j = Number(action.j)
    const i = Number(action.i)
    if (
      !Number.isInteger(j) || !Number.isInteger(i) ||
      j < 0 || j >= DOSKA_OLCHAMI || i < 0 || i >= DOSKA_OLCHAMI ||
      !s.b[j] || !s.b[i] || s.b[j] !== s.b[i] || !near2048(j, i)
    ) {
      return { ok: false, xato: 'Juftlik sharti bajarilmadi' }
    }
    const oldSnap = holatNusxa2048(s)
    const n = s.b[i]
    s.b[j] = 0
    s.b[i]++
    s.score = Math.min(MAX_SAFE_BALL, s.score + award2048(n, s.level))
    const cleared = afterStep(s, oldSnap)
    return { ok: true, changed: true, state: s, cleared }
  }

  if (action.t === 'x') {
    return { ok: false, xato: 'Aralashtirish funksiyasi olib tashlangan' }
  }

  if (action.t === 'u') {
    if (!s.prev) return { ok: false, xato: 'Qaytariladigan yurish yo‘q' }
    if ((s.undoLeft ?? 0) <= 0) return { ok: false, xato: `Qaytarish limiti tugadi (0/${MAX_UNDO_2048})` }
    const restored = holatNusxa2048(s.prev)
    restored.undoLeft = Math.max(0, (s.undoLeft ?? 1) - 1)
    return { ok: true, changed: true, state: restored, cleared: null }
  }

  return { ok: false, xato: 'Noma’lum amal turi' }
}

/**
 * Klientdan kelgan yurishlar paketini serverdagi tasdiqlangan holat ustida qayta o'ynash.
 */
export function yurishlarniTasdiqla2048(boshlangichHolat, amallar) {
  if (!Array.isArray(amallar) || amallar.length === 0) {
    return { ok: false, xato: 'Yurishlar ro‘yxati bo‘sh' }
  }
  if (amallar.length > MAX_YURISH_PAKETI) {
    return { ok: false, xato: `Bir paketda ko‘pi bilan ${MAX_YURISH_PAKETI} ta yurish yuborish mumkin` }
  }
  let joriy = holatniTekshir2048(boshlangichHolat)
  if (!joriy) {
    return { ok: false, xato: 'Server holati yaroqsiz' }
  }
  const ochilganBosqichlar = []
  let bajarilgan = 0
  for (let idx = 0; idx < amallar.length; idx++) {
    const res = amalQolla2048(joriy, amallar[idx])
    if (!res.ok) {
      return { ok: false, xato: `${idx + 1}-amalda xato: ${res.xato}`, amalIndeksi: idx }
    }
    joriy = res.state
    if (res.changed) bajarilgan++
    if (res.cleared) ochilganBosqichlar.push(res.cleared)
  }
  return {
    ok: true,
    holat: joriy,
    bajarilgan,
    ochilganBosqichlar,
  }
}

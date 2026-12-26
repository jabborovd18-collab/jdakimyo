// test/helpers/in-memory-sorov-limit.mjs
// Haqiqiy tezlikOshdimiDb tranzaksiyalari uchun xotira ichidagi Prisma sorovLimit modeli
const RUXSAT_USTUNLAR = new Set(['id', 'kalit', 'soni', 'oynaBoshi', 'yangilandi'])

function maydonlarniTekshir(obj, amal) {
  if (!obj || typeof obj !== 'object') return
  for (const k of Object.keys(obj)) {
    if (!RUXSAT_USTUNLAR.has(k)) {
      throw new Error(`Unknown argument \`${k}\` on SorovLimit.${amal}`)
    }
  }
}

function qiymatQolla(mavjud, data) {
  const yangi = { ...mavjud }
  for (const [k, v] of Object.entries(data || {})) {
    if (v && typeof v === 'object' && typeof v.increment === 'number') {
      yangi[k] = (Number(yangi[k]) || 0) + v.increment
    } else {
      yangi[k] = v
    }
  }
  return yangi
}

export function yaratSorovLimitMock() {
  const store = new Map()
  return {
    sorovLimit: {
      async findUnique({ where }) {
        const yozuv = store.get(where?.kalit)
        return yozuv ? { ...yozuv } : null
      },
      async upsert({ where, create, update }) {
        maydonlarniTekshir(create, 'upsert.create')
        maydonlarniTekshir(update, 'upsert.update')
        const k = where?.kalit || create?.kalit
        const mavjud = store.get(k)
        const yangi = mavjud
          ? qiymatQolla(mavjud, update)
          : { id: k, kalit: k, soni: 1, oynaBoshi: new Date(), ...create }
        store.set(k, yangi)
        return { ...yangi }
      },
      async update({ where, data }) {
        maydonlarniTekshir(data, 'update.data')
        const k = where?.kalit
        const mavjud = store.get(k) || { id: k, kalit: k, soni: 0, oynaBoshi: new Date() }
        const yangi = qiymatQolla(mavjud, data)
        store.set(k, yangi)
        return { ...yangi }
      },
      async updateMany({ where, data }) {
        maydonlarniTekshir(data, 'updateMany.data')
        let count = 0
        for (const [k, row] of store.entries()) {
          if (where?.kalit !== undefined && row.kalit !== where.kalit) continue
          if (where?.soni !== undefined && row.soni !== where.soni) continue
          store.set(k, qiymatQolla(row, data))
          count += 1
        }
        return { count }
      },
      async deleteMany() {
        const count = store.size
        store.clear()
        return { count }
      },
    },
  }
}

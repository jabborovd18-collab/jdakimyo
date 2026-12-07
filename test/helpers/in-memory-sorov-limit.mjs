// test/helpers/in-memory-sorov-limit.mjs
// Haqiqiy tezlikOshdimiDb tranzaksiyalari uchun xotira ichidagi Prisma sorovLimit modeli
export function yaratSorovLimitMock() {
  const store = new Map()
  return {
    sorovLimit: {
      async findUnique({ where }) {
        const yozuv = store.get(where?.kalit)
        return yozuv ? { ...yozuv } : null
      },
      async upsert({ where, create, update }) {
        const k = where?.kalit || create?.kalit
        const mavjud = store.get(k)
        const yangi = mavjud
          ? { ...mavjud, ...update }
          : { id: k, kalit: k, soni: 1, oynaBoshi: new Date(), ...create }
        store.set(k, yangi)
        return { ...yangi }
      },
      async update({ where, data }) {
        const k = where?.kalit
        const mavjud = store.get(k) || { id: k, kalit: k, soni: 0, oynaBoshi: new Date() }
        const yangi = { ...mavjud, ...data }
        store.set(k, yangi)
        return { ...yangi }
      },
      async deleteMany() {
        const count = store.size
        store.clear()
        return { count }
      },
    },
  }
}

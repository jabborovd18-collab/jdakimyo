// test/helpers/mocks/prisma.mjs
import { mockState } from './state.mjs'

function getModelProxy(modelName) {
  return new Proxy(
    {},
    {
      get(_, method) {
        const target = mockState.prisma?.[modelName]
        if (target && typeof target[method] === 'function') {
          return target[method].bind(target)
        }
        if (method === 'then') return undefined
        throw new Error(`[mock prisma] ${String(modelName)}.${String(method)} aniqlanmagan`)
      },
    },
  )
}

export const prisma = new Proxy(
  {},
  {
    get(_, prop) {
      if (prop === '$transaction') {
        if (typeof mockState.prisma?.$transaction === 'function') {
          return mockState.prisma.$transaction
        }
        return async (fnOrArray) => {
          if (typeof fnOrArray === 'function') return fnOrArray(prisma)
          if (Array.isArray(fnOrArray)) return Promise.all(fnOrArray)
          return null
        }
      }
      if (prop === '$queryRaw' || prop === '$executeRaw') {
        return typeof mockState.prisma?.[prop] === 'function'
          ? mockState.prisma[prop]
          : async () => []
      }
      if (prop === 'then') return undefined
      return getModelProxy(prop)
    },
  },
)

export default prisma

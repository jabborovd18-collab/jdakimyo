// test/helpers/mocks/next-auth.mjs
import { mockState } from './state.mjs'

export async function getServerSession() {
  return mockState.session
}

export default function NextAuth() {
  return async () => new Response('ok')
}

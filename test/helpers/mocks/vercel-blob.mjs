// test/helpers/mocks/vercel-blob.mjs
import { mockState } from './state.mjs'

export async function put(kalit, buffer, options = {}) {
  const rec = { kalit, size: buffer?.length || 0, options }
  mockState.blobPuts.push(rec)
  return {
    url: `https://blob.test/${kalit}`,
    pathname: kalit,
    contentType: options.contentType || 'application/octet-stream',
  }
}

export async function del(url) {
  mockState.blobDeletes.push(url)
}

// test/helpers/mocks/vercel-blob.mjs
import { mockState } from './state.mjs'

export async function put(kalit, buffer, options = {}) {
  if (mockState.blobFail) {
    throw new Error(typeof mockState.blobFail === 'string' ? mockState.blobFail : 'Blob storage unavailable')
  }
  const rec = { kalit, size: buffer?.length || 0, buffer: Buffer.isBuffer(buffer) ? Buffer.from(buffer) : null, options }
  mockState.blobPuts.push(rec)
  return {
    url: `https://public.blob.vercel-storage.com/${kalit}`,
    pathname: kalit,
    contentType: options.contentType || 'application/octet-stream',
  }
}

export async function del(url) {
  mockState.blobDeletes.push(url)
}

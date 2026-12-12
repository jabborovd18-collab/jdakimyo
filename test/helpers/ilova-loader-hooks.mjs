// test/helpers/ilova-loader-hooks.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const MOCK_DIR = path.join(ROOT_DIR, 'test', 'helpers', 'mocks')

const FILE_MOCKS = new Map([
  [path.join(ROOT_DIR, 'lib', 'prisma.js'), path.join(MOCK_DIR, 'prisma.mjs')],
  [path.join(ROOT_DIR, 'lib', 'telegram.js'), path.join(MOCK_DIR, 'telegram.mjs')],
  [path.join(ROOT_DIR, 'lib', 'bildirishnoma.js'), path.join(MOCK_DIR, 'bildirishnoma.mjs')],
  [path.join(ROOT_DIR, 'app', 'api', 'auth', '[...nextauth]', 'route.js'), path.join(MOCK_DIR, 'auth-options.mjs')],
])

const PKG_MOCKS = new Map([
  ['node:dns/promises', path.join(MOCK_DIR, 'dns-promises.mjs')],
  ['next-auth', path.join(MOCK_DIR, 'next-auth.mjs')],
  ['@vercel/blob', path.join(MOCK_DIR, 'vercel-blob.mjs')],
  ['web-push', path.join(MOCK_DIR, 'web-push.mjs')],
  ['next/server', path.join(ROOT_DIR, 'node_modules', 'next', 'server.js')],
])

function resolveWithExtension(absPath) {
  if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) return absPath
  for (const ext of ['.js', '.mjs', '.json']) {
    if (fs.existsSync(absPath + ext)) return absPath + ext
  }
  const indexJs = path.join(absPath, 'index.js')
  if (fs.existsSync(indexJs)) return indexJs
  return null
}

export async function resolve(specifier, context, nextResolve) {
  if (PKG_MOCKS.has(specifier)) {
    return { url: pathToFileURL(PKG_MOCKS.get(specifier)).href, shortCircuit: true }
  }

  let candidate = null
  if (specifier.startsWith('@/')) {
    candidate = resolveWithExtension(path.join(ROOT_DIR, specifier.slice(2)))
  } else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL))
    candidate = resolveWithExtension(path.resolve(parentDir, specifier))
  }

  if (candidate) {
    if (FILE_MOCKS.has(candidate)) {
      return { url: pathToFileURL(FILE_MOCKS.get(candidate)).href, shortCircuit: true }
    }
    return { url: pathToFileURL(candidate).href, shortCircuit: true }
  }

  return nextResolve(specifier, context)
}

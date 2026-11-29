import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    dir: {
      type: 'string',
      default: '.vercel/output/functions/__fallback.func',
    },
    runs: { type: 'string', default: '15' },
    path: { type: 'string', default: '/api/me' },
    modules: { type: 'boolean', default: false },
    files: { type: 'boolean', default: false },
  },
})

const functionDir = resolve(values.dir)
const runs = Number(values.runs)

const env = {
  PATH: process.env.PATH,
  NODE_ENV: 'production',
  VERCEL: '1',
  VERCEL_ENV: 'production',
  NUXT_DATABASE_URL: 'postgres://boot:time@127.0.0.1:9/boot',
  NUXT_BETTER_AUTH_SECRET: 'a-boot-time-secret-that-is-long-enough-to-use',
  NUXT_PRODUCTION_URL: 'http://localhost',
  NUXT_PUBLIC_SENTRY_DSN: 'http://public@127.0.0.1:9/1',
}

const bootChild = `
const startCpu = process.cpuUsage()
const startedAt = performance.now()
const { default: handler } = await import('./index.mjs')
const importedAt = performance.now()
const importCpu = process.cpuUsage(startCpu)
const { createServer, request } = await import('node:http')
const server = createServer(handler)
await new Promise(done => server.listen(0, '127.0.0.1', done))
const requestCpuStart = process.cpuUsage()
const requestStartedAt = performance.now()
const status = await new Promise((done, fail) => {
  const outgoing = request(
    { port: server.address().port, host: '127.0.0.1', path: process.argv[1] },
    response => response.resume().on('end', () => done(response.statusCode)),
  )
  outgoing.on('error', fail)
  outgoing.end()
})
const answeredAt = performance.now()
const requestCpu = process.cpuUsage(requestCpuStart)
const totalCpu = process.cpuUsage()
const ms = usage => (usage.user + usage.system) / 1000
process.stdout.write(JSON.stringify({
  status,
  nodeMs: startedAt,
  importMs: importedAt - startedAt,
  importCpuMs: ms(importCpu),
  requestMs: answeredAt - requestStartedAt,
  requestCpuMs: ms(requestCpu),
  totalMs: answeredAt,
  totalCpuMs: ms(totalCpu),
  files: globalThis.loadedFiles,
}), () => process.exit(0))
`

const fileHooks = `
import { registerHooks } from 'node:module'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
globalThis.loadedFiles = []
registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith('file:')) {
      globalThis.loadedFiles.push([url, statSync(fileURLToPath(url)).size])
    }
    return nextLoad(url, context)
  },
})
`

const moduleChild = `
const startCpu = process.cpuUsage()
const startedAt = performance.now()
await import(process.argv[1])
const cpu = process.cpuUsage(startCpu)
process.stdout.write(JSON.stringify({
  ms: performance.now() - startedAt,
  cpuMs: (cpu.user + cpu.system) / 1000,
}), () => process.exit(0))
`

function runChild(source, argument) {
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '--eval', source, argument],
    { cwd: functionDir, env, encoding: 'utf8' },
  )
  const line = result.stdout.trim().split('\n').at(-1)

  try {
    return JSON.parse(line)
  } catch {
    throw new Error(
      `A boot run failed:\n${result.stdout}\n${result.stderr}`.trim(),
    )
  }
}

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

function medians(samples) {
  return Object.fromEntries(
    Object.keys(samples[0])
      .filter(key => key !== 'status' && key !== 'files')
      .map(key => [key, Math.round(median(samples.map(s => s[key])))]),
  )
}

function repeat(source, argument) {
  runChild(source, argument)

  return Array.from({ length: runs }, () => runChild(source, argument))
}

function externalImports() {
  const files = [
    join(functionDir, 'index.mjs'),
    join(functionDir, 'chunks/nitro/nitro.mjs'),
  ]
  const specifiers = new Set()
  const pattern = /^import\s+(?:[^'"]*?from\s+)?['"]([^'"]+)['"]/gm

  for (const file of files) {
    for (const [, specifier] of readFileSync(file, 'utf8').matchAll(pattern)) {
      if (specifier.startsWith('.') || specifier.startsWith('node:')) continue
      if (builtinModules.includes(specifier)) continue
      specifiers.add(specifier)
    }
  }

  return [...specifiers]
}

if (!existsSync(join(functionDir, 'index.mjs'))) {
  console.error(
    `No function at ${functionDir}. Build it first: NITRO_PRESET=vercel pnpm build`,
  )
  process.exit(1)
}

function packageOf(url) {
  const inPackage = url.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)

  if (inPackage) return inPackage[1]

  return url.slice(url.indexOf(functionDir) + functionDir.length + 1)
}

if (values.files) {
  const { files } = runChild(fileHooks + bootChild, values.path)
  const packages = new Map()

  for (const [url, bytes] of files) {
    const name = packageOf(url)
    const entry = packages.get(name) ?? { files: 0, kb: 0 }

    entry.files += 1
    entry.kb += bytes / 1024
    packages.set(name, entry)
  }

  const rows = [...packages]
    .map(([name, { files: count, kb }]) => ({
      package: name,
      files: count,
      kb: Math.round(kb),
    }))
    .sort((a, b) => b.kb - a.kb)

  console.info(
    `${files.length} files loaded to boot and answer GET ${values.path}`,
  )
  console.table(rows.slice(0, 30))
} else if (values.modules) {
  const rows = externalImports()
    .map(specifier => ({
      module: specifier,
      ...medians(repeat(moduleChild, specifier)),
    }))
    .sort((a, b) => b.cpuMs - a.cpuMs)

  console.table(rows)
} else {
  const samples = repeat(bootChild, values.path)

  console.info(
    `${runs} cold boots of ${functionDir}, first request GET ${values.path} (status ${samples[0].status}), medians in ms`,
  )
  console.table(medians(samples))
}

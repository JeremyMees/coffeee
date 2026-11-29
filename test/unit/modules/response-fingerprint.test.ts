import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { responseFingerprint } from '../../../modules/response-fingerprint'

let root: string

function write(path: string, contents: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), contents)
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'coffeee-fingerprint-'))
  write(
    '.nuxt/tsconfig.server.json',
    JSON.stringify({
      compilerOptions: {
        strict: true,
        module: 'ESNext',
        moduleResolution: 'Bundler',
        noEmit: true,
      },
      include: ['../server/**/*'],
    }),
  )
  write(
    'server/db/migrations/meta/_journal.json',
    JSON.stringify({ entries: [{ idx: 0, tag: '0000_first' }] }),
  )
  write(
    'server/api/stock.get.ts',
    `export default async () => [{ id: 'ayele', name: 'Ayele Fulasa', rating: 4 as number | null }]`,
  )
  write('server/api/coffees.post.ts', `export default () => ({ id: 'ayele' })`)
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('responseFingerprint', () => {
  it('stays the same when neither a response nor the schema changes', () => {
    const before = responseFingerprint(root)

    write(
      'server/api/stock.get.ts',
      `const rated = 4 as number | null\n\nexport default async () => {\n  return [{ name: 'Kiamabara', rating: rated, id: 'kiamabara' }]\n}`,
    )

    expect(responseFingerprint(root)).toBe(before)
  })

  it('changes when a response gains a field', () => {
    const before = responseFingerprint(root)

    write(
      'server/api/stock.get.ts',
      `export default async () => [{ id: 'ayele', name: 'Ayele Fulasa', rating: 4 as number | null, roaster: 'Square Mile' }]`,
    )

    expect(responseFingerprint(root)).not.toBe(before)
  })

  it('changes when the type of a field changes', () => {
    const before = responseFingerprint(root)

    write(
      'server/api/stock.get.ts',
      `export default async () => [{ id: 'ayele', name: 'Ayele Fulasa', rating: '4' }]`,
    )

    expect(responseFingerprint(root)).not.toBe(before)
  })

  it('changes when a migration changes the database schema', () => {
    const before = responseFingerprint(root)

    write(
      'server/db/migrations/meta/_journal.json',
      JSON.stringify({
        entries: [
          { idx: 0, tag: '0000_first' },
          { idx: 1, tag: '0001_second' },
        ],
      }),
    )

    expect(responseFingerprint(root)).not.toBe(before)
  })

  it('ignores what changes answer, since they are never saved', () => {
    const before = responseFingerprint(root)

    write(
      'server/api/coffees.post.ts',
      `export default () => ({ id: 'ayele', name: 'Ayele Fulasa' })`,
    )

    expect(responseFingerprint(root)).toBe(before)
  })

  it('asks for nuxt prepare when the server types are missing', () => {
    rmSync(join(root, '.nuxt'), { recursive: true })

    expect(() => responseFingerprint(root)).toThrow('nuxt prepare')
  })
})

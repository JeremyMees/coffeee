import { readFileSync } from 'node:fs'
import { glob } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

const loadedOnDemand = ['web-push', 'sharp', '@vercel/blob']

async function serverFiles() {
  const files: string[] = []

  for await (const file of glob('server/**/*.ts', {
    exclude: ['server/tasks/**'],
  })) {
    files.push(file)
  }

  return files
}

describe('modules most requests do not need', () => {
  it.each(loadedOnDemand)(
    'loads %s only when a request uses it, never at boot',
    async name => {
      const staticImport = new RegExp(
        `^import\\s+(?!type\\b)[^;]*?from\\s+'${name.replace('/', '\\/')}'`,
        'm',
      )
      const importers = (await serverFiles()).filter(file =>
        staticImport.test(readFileSync(file, 'utf8')),
      )

      expect(importers).toEqual([])
    },
  )
})

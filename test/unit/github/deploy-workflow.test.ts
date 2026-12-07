import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const workflow = readFileSync(
  new URL('../../../.github/workflows/deploy.yaml', import.meta.url),
  'utf8',
)

function variables(flag: string) {
  const pattern = new RegExp(`${flag} (NUXT_PUBLIC_\\w+)=(\\S+)`, 'g')

  return Object.fromEntries(
    [...workflow.matchAll(pattern)].map(([, name, value]) => [name, value]),
  )
}

describe('the production deploy', () => {
  it('gives the build every public value the functions get, so the static pages have them too', () => {
    const runtime = variables('--env')
    const build = variables('--build-env')

    expect(Object.keys(runtime)).toContain('NUXT_PUBLIC_SENTRY_DSN')
    for (const [name, value] of Object.entries(runtime)) {
      expect(build[name], name).toBe(value)
    }
  })
})

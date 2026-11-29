import { testUtils } from 'better-auth/plugins'
import type { TestHelpers } from 'better-auth/plugins'
import { createAuth } from '#server/utils/auth'
import type { TestDatabase } from '#test/support/types'

export async function createTestAuth(db: TestDatabase) {
  const auth = createAuth({
    db,
    secret: 'a-test-secret-that-is-long-enough-to-use',
    productionUrl: 'http://localhost:3000',
    adminEmail: 'jeremy@example.com',
    google: { clientId: 'google-id', clientSecret: 'google-secret' },
    plugins: [testUtils()],
  })
  const { test } = (await auth.$context) as unknown as { test: TestHelpers }

  async function signIn(userId: string) {
    const { headers } = await test.login({ userId })

    return headers
  }

  return { auth, signIn }
}

export function keepCookies(headers: Headers, response: Response) {
  const jar = new Map(
    (headers.get('cookie') ?? '')
      .split('; ')
      .filter(Boolean)
      .map(pair => [pair.slice(0, pair.indexOf('=')), pair] as const),
  )

  for (const cookie of response.headers.getSetCookie()) {
    const [pair = ''] = cookie.split(';')
    const name = pair.slice(0, pair.indexOf('='))

    if (pair.endsWith('=') || /max-age=0\b/i.test(cookie)) jar.delete(name)
    else jar.set(name, pair)
  }

  headers.set('cookie', [...jar.values()].join('; '))

  return headers
}

import { eq } from 'drizzle-orm'
import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { user } from '#server/db/schemas'
import { newTally, tallyQueries } from '#server/utils/query-tally'
import { requireEditor, requireUser } from '#server/utils/session'
import { createTestAuth, keepCookies } from '#test/support/auth'
import { createTestDatabase, createTestUser } from '#test/support/database'
import type { TestAuth, TestDatabase } from '#test/support/types'

const current = vi.hoisted(() => ({
  auth: undefined as unknown,
  db: undefined as unknown,
}))

vi.mock('#server/utils/auth', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAuth: () => (current.auth as TestAuth).auth,
}))

vi.mock('#server/utils/db', () => ({
  useDb: () => current.db,
}))

let testAuth: TestAuth
let db: TestDatabase

beforeEach(async () => {
  db = (await createTestDatabase()).db
  testAuth = await createTestAuth(db)
  current.auth = testAuth
  current.db = db
})

afterEach(() => {
  vi.useRealTimers()
})

const router = createRouter()
  .get(
    '/user',
    defineEventHandler(async event => (await requireUser(event)).role),
  )
  .get(
    '/editor',
    defineEventHandler(async event => (await requireEditor(event)).role),
  )
const handle = toWebHandler(createApp().use(router))

async function counted(path: string, headers: Headers) {
  const tally = newTally()
  const response = await tallyQueries(tally, () =>
    handle(new Request(`http://localhost:3000${path}`, { headers })),
  )
  keepCookies(headers, response)

  return { response, queries: tally.queries }
}

async function signedIn(role: 'admin' | 'user') {
  const member = await createTestUser(db, { role })
  const headers = await testAuth.signIn(member.id)

  return { member, headers }
}

describe('requireUser', () => {
  it('looks the session up once, then reads it from the cookie for an hour', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { headers } = await signedIn('user')

    const first = await counted('/user', headers)
    vi.advanceTimersByTime(59 * 60 * 1000)
    const withinTheHour = await counted('/user', headers)

    expect(first.queries).toBeGreaterThan(0)
    expect(withinTheHour.response.status).toBe(200)
    expect(withinTheHour.queries).toBe(0)
  })

  it('looks the session up again after the hour', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { headers } = await signedIn('user')

    await counted('/user', headers)
    vi.advanceTimersByTime(61 * 60 * 1000)
    const afterTheHour = await counted('/user', headers)

    expect(afterTheHour.response.status).toBe(200)
    expect(afterTheHour.queries).toBeGreaterThan(0)
  })
})

describe('requireEditor', () => {
  it('trusts the cookie for someone without admin powers', async () => {
    const { headers } = await signedIn('user')
    await counted('/editor', headers)

    const { response, queries } = await counted('/editor', headers)

    expect(await response.text()).toBe('user')
    expect(queries).toBe(0)
  })

  it('checks an admin role against the database', async () => {
    const { member, headers } = await signedIn('admin')
    await counted('/editor', headers)

    await db.update(user).set({ role: 'user' }).where(eq(user.id, member.id))
    const cached = await counted('/user', headers)
    const checked = await counted('/editor', headers)

    expect(await cached.response.text()).toBe('admin')
    expect(await checked.response.text()).toBe('user')
  })
})

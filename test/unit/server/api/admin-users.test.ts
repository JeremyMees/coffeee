import { createApp, createRouter, toWebHandler } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import changeHandler from '#server/api/admin/users/[userId].patch'
import listHandler from '#server/api/admin/users/index.get'
import { createTestAuth } from '#test/support/auth'
import type { TestAuth, TestDatabase } from '#test/support/types'
import { createTestDatabase, createTestUser } from '#test/support/database'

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

function request(path: string, init: RequestInit = {}) {
  const router = createRouter()
    .get('/api/admin/users', listHandler)
    .patch('/api/admin/users/:userId', changeHandler)
  const app = createApp().use(router)

  const headers = new Headers(init.headers)
  headers.set('host', 'localhost:3000')

  return toWebHandler(app)(
    new Request(`http://localhost:3000${path}`, { ...init, headers }),
  )
}

async function signInAs(role: 'admin' | 'user', name = 'Ada') {
  const user = await createTestUser(db, { role, name })
  const headers = await testAuth.signIn(user.id)
  headers.set('content-type', 'application/json')

  return { user, headers }
}

function patch(headers: Headers, userId: string, body: unknown) {
  return request(`/api/admin/users/${userId}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  })
}

describe('admin user routes', () => {
  it('refuses anonymous requests', async () => {
    const response = await request('/api/admin/users')

    expect(response.status).toBe(401)
  })

  it('refuses users who are not admins', async () => {
    const { user, headers } = await signInAs('user')

    const list = await request('/api/admin/users', { headers })
    const change = await patch(headers, user.id, { role: 'admin' })

    expect(list.status).toBe(403)
    expect(change.status).toBe(403)
  })

  it('lists everyone who joined', async () => {
    const { headers } = await signInAs('admin')
    await createTestUser(db, { name: 'Tom' })

    const response = await request('/api/admin/users', { headers })

    expect(await response.json()).toMatchObject([
      { name: 'Ada', role: 'admin', paused: false },
      { name: 'Tom', role: 'user', paused: false },
    ])
  })

  it('pauses someone and makes someone an admin', async () => {
    const { headers } = await signInAs('admin')
    const tom = await createTestUser(db, { name: 'Tom' })

    const paused = await patch(headers, tom.id, { paused: true })
    const promoted = await patch(headers, tom.id, { role: 'admin' })

    expect(paused.status).toBe(200)
    expect(await promoted.json()).toMatchObject({
      id: tom.id,
      role: 'admin',
      paused: true,
    })
  })

  it('signs a paused user out', async () => {
    const { headers } = await signInAs('admin')
    const tom = await signInAs('user', 'Tom')

    await patch(headers, tom.user.id, { paused: true })
    const after = await request('/api/admin/users', { headers: tom.headers })

    expect([401, 403]).toContain(after.status)
  })

  it('takes admin rights away at once', async () => {
    const { headers } = await signInAs('admin')
    const tom = await signInAs('admin', 'Tom')

    await patch(headers, tom.user.id, { role: 'user' })
    const after = await request('/api/admin/users', { headers: tom.headers })

    expect(after.status).toBe(403)
  })

  it('refuses to change your own account', async () => {
    const { user, headers } = await signInAs('admin')

    const response = await patch(headers, user.id, { role: 'user' })

    expect(response.status).toBe(409)
  })

  it('refuses an empty or unknown change', async () => {
    const { headers } = await signInAs('admin')
    const tom = await createTestUser(db, { name: 'Tom' })

    const empty = await patch(headers, tom.id, {})
    const unknown = await patch(headers, tom.id, { role: 'owner' })

    expect(empty.status).toBe(400)
    expect(unknown.status).toBe(400)
  })

  it('says when there is no such user', async () => {
    const { headers } = await signInAs('admin')

    const response = await patch(headers, 'nobody', { role: 'admin' })

    expect(response.status).toBe(404)
  })
})

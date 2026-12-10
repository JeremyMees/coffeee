import { describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { session, user } from '#server/db/schemas'
import { changeUser, listUsers } from '#server/utils/users'
import { createTestDatabase, createTestUser } from '#test/support/database'

async function setup() {
  const { db } = await createTestDatabase()
  const admin = await createTestUser(db, {
    name: 'Ada',
    email: 'ada@example.com',
    role: 'admin',
  })
  const tom = await createTestUser(db, {
    name: 'Tom',
    email: 'tom@example.com',
    role: null,
  })

  return { db, admin, tom }
}

async function signIn(
  db: Awaited<ReturnType<typeof setup>>['db'],
  userId: string,
) {
  await db.insert(session).values({
    id: crypto.randomUUID(),
    token: crypto.randomUUID(),
    userId,
    expiresAt: new Date(Date.now() + 60_000),
  })
}

async function sessionsOf(
  db: Awaited<ReturnType<typeof setup>>['db'],
  userId: string,
) {
  return db.select().from(session).where(eq(session.userId, userId))
}

describe('listUsers', () => {
  it('lists everyone by name with their role, whether they are paused and when they joined', async () => {
    const { db, admin, tom } = await setup()

    expect(await listUsers(db)).toEqual([
      {
        id: admin.id,
        name: 'Ada',
        email: 'ada@example.com',
        role: 'admin',
        paused: false,
        joinedAt: admin.createdAt,
      },
      {
        id: tom.id,
        name: 'Tom',
        email: 'tom@example.com',
        role: 'user',
        paused: false,
        joinedAt: tom.createdAt,
      },
    ])
  })
})

describe('changeUser', () => {
  it('makes a user an admin and back', async () => {
    const { db, admin, tom } = await setup()

    const promoted = await changeUser(db, {
      userId: tom.id,
      adminId: admin.id,
      changes: { role: 'admin' },
    })
    const demoted = await changeUser(db, {
      userId: tom.id,
      adminId: admin.id,
      changes: { role: 'user' },
    })

    expect(promoted).toMatchObject({
      outcome: 'changed',
      user: { role: 'admin' },
    })
    expect(demoted).toMatchObject({
      outcome: 'changed',
      user: { role: 'user' },
    })
  })

  it('pauses a user and signs them out everywhere', async () => {
    const { db, admin, tom } = await setup()
    await signIn(db, tom.id)
    await signIn(db, admin.id)

    const paused = await changeUser(db, {
      userId: tom.id,
      adminId: admin.id,
      changes: { paused: true },
    })

    expect(paused).toMatchObject({ outcome: 'changed', user: { paused: true } })
    expect(await sessionsOf(db, tom.id)).toEqual([])
    expect(await sessionsOf(db, admin.id)).toHaveLength(1)
  })

  it('unpauses a user and clears any ban Better Auth set', async () => {
    const { db, admin, tom } = await setup()
    await db
      .update(user)
      .set({ banned: true, banReason: 'Spam', banExpires: new Date() })
      .where(eq(user.id, tom.id))

    const unpaused = await changeUser(db, {
      userId: tom.id,
      adminId: admin.id,
      changes: { paused: false },
    })
    const [found] = await db.select().from(user).where(eq(user.id, tom.id))

    expect(unpaused).toMatchObject({ user: { paused: false } })
    expect(found).toMatchObject({
      banned: false,
      banReason: null,
      banExpires: null,
    })
  })

  it('leaves the role alone when only pausing', async () => {
    const { db, admin } = await setup()
    const other = await createTestUser(db, { role: 'admin' })

    const paused = await changeUser(db, {
      userId: other.id,
      adminId: admin.id,
      changes: { paused: true },
    })

    expect(paused).toMatchObject({ user: { role: 'admin', paused: true } })
  })

  it('refuses to change the admin who asks', async () => {
    const { db, admin } = await setup()
    await signIn(db, admin.id)

    const result = await changeUser(db, {
      userId: admin.id,
      adminId: admin.id,
      changes: { paused: true, role: 'user' },
    })

    expect(result).toEqual({ outcome: 'self' })
    expect(await listUsers(db)).toMatchObject([
      { id: admin.id, role: 'admin', paused: false },
      expect.anything(),
    ])
    expect(await sessionsOf(db, admin.id)).toHaveLength(1)
  })

  it('says when there is no such user', async () => {
    const { db, admin } = await setup()

    expect(
      await changeUser(db, {
        userId: 'nobody',
        adminId: admin.id,
        changes: { role: 'admin' },
      }),
    ).toEqual({ outcome: 'notFound' })
  })
})

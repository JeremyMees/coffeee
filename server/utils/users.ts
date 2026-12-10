import { asc, eq } from 'drizzle-orm'
import type { Database } from '#server/types/database'
import type { UserChanges } from '#shared/types/users'
import { session, user } from '#server/db/schemas'

const listed = {
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  banned: user.banned,
  createdAt: user.createdAt,
}

function shown(found: {
  id: string
  name: string
  email: string
  role: string | null
  banned: boolean | null
  createdAt: Date
}) {
  return {
    id: found.id,
    name: found.name,
    email: found.email,
    role: found.role === 'admin' ? ('admin' as const) : ('user' as const),
    paused: found.banned === true,
    joinedAt: found.createdAt,
  }
}

export async function listUsers(db: Database) {
  const found = await db
    .select(listed)
    .from(user)
    .orderBy(asc(user.name), asc(user.createdAt))

  return found.map(shown)
}

export async function changeUser(
  db: Database,
  input: { userId: string; adminId: string; changes: UserChanges },
) {
  if (input.userId === input.adminId) return { outcome: 'self' as const }

  const { role, paused } = input.changes

  return db.transaction(async tx => {
    const [changed] = await tx
      .update(user)
      .set({
        ...(role === undefined ? {} : { role }),
        ...(paused === undefined
          ? {}
          : { banned: paused, banReason: null, banExpires: null }),
        updatedAt: new Date(),
      })
      .where(eq(user.id, input.userId))
      .returning(listed)

    if (!changed) return { outcome: 'notFound' as const }

    if (paused) {
      await tx.delete(session).where(eq(session.userId, input.userId))
    }

    return { outcome: 'changed' as const, user: shown(changed) }
  })
}

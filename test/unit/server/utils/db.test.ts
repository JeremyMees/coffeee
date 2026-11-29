import { attachDatabasePool } from '@vercel/functions'
import type { Pool } from 'pg'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { connectDb, idleConnectionMillis } from '#server/utils/db'

vi.mock('@vercel/functions', () => ({ attachDatabasePool: vi.fn() }))

const connectionString = 'postgres://coffeee@localhost:5432/coffeee'

afterEach(() => {
  vi.clearAllMocks()
})

function poolOf(db: ReturnType<typeof connectDb>) {
  return db.$client as unknown as Pool
}

describe('connectDb', () => {
  it('keeps idle connections open for a minute so warm requests reuse them', async () => {
    const db = connectDb(connectionString)

    expect(poolOf(db).options.idleTimeoutMillis).toBe(60 * 1000)

    await poolOf(db).end()
  })

  it('closes idle connections well before Neon suspends after 5 minutes', () => {
    expect(idleConnectionMillis).toBeLessThan(5 * 60 * 1000)
  })

  it('lets Vercel release the idle connections before the instance suspends', async () => {
    const db = connectDb(connectionString)

    expect(attachDatabasePool).toHaveBeenCalledOnce()
    expect(vi.mocked(attachDatabasePool).mock.calls[0]![0]).toMatchObject({
      options: { idleTimeoutMillis: idleConnectionMillis },
    })

    await poolOf(db).end()
  })
})

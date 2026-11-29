import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'
import { coffee, purchase } from '#server/db/schemas'
import { qualified } from '#server/utils/sql'

const dialect = new PgDialect()

describe('a qualified column', () => {
  it('names its table, so a subquery cannot mistake it for its own column', () => {
    expect(dialect.sqlToQuery(qualified(coffee.id)).sql).toBe('"coffee"."id"')
    expect(dialect.sqlToQuery(qualified(purchase.coffeeId)).sql).toBe(
      '"purchase"."coffeeId"',
    )
  })
})

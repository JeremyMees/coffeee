import { sql } from 'drizzle-orm'
import {
  check,
  foreignKey,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core'
import { roastedForOptions, roastLevels } from '../../../shared/utils/coffee'
import { newCode } from '../../../shared/utils/slugs'
import { user } from './auth.schema'

export const roastLevel = pgEnum('roastLevel', roastLevels)
export const roastedFor = pgEnum('roastedFor', roastedForOptions)

export const origin = pgTable('origin', {
  code: text().primaryKey(),
  name: text().notNull(),
  nameKey: text().notNull(),
})

export const roaster = pgTable(
  'roaster',
  {
    id: text().primaryKey().$defaultFn(newCode),
    name: text().notNull(),
    nameKey: text().notNull(),
    website: text(),
    countryCode: text(),
    city: text(),
    logoUrl: text(),
    createdBy: text(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  table => [
    unique('roasterNameKeyUnique').on(table.nameKey),
    foreignKey({
      name: 'roasterCountryCodeFk',
      columns: [table.countryCode],
      foreignColumns: [origin.code],
    }),
    foreignKey({
      name: 'roasterCreatedByFk',
      columns: [table.createdBy],
      foreignColumns: [user.id],
    }).onDelete('set null'),
  ],
)

export const coffee = pgTable(
  'coffee',
  {
    id: text().primaryKey().$defaultFn(newCode),
    roasterId: text().notNull(),
    name: text().notNull(),
    nameKey: text().notNull(),
    roastLevel: roastLevel().notNull(),
    roastedFor: roastedFor().notNull(),
    altitudeFrom: integer(),
    altitudeTo: integer(),
    link: text(),
    photoUrl: text(),
    createdBy: text(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  table => [
    unique('coffeeRoasterIdNameKeyUnique').on(table.roasterId, table.nameKey),
    check(
      'coffeeAltitudeRangeCheck',
      sql`(${table.altitudeFrom} is null) = (${table.altitudeTo} is null) and ${table.altitudeFrom} between 0 and ${table.altitudeTo}`,
    ),
    foreignKey({
      name: 'coffeeRoasterIdFk',
      columns: [table.roasterId],
      foreignColumns: [roaster.id],
    }).onUpdate('cascade'),
    foreignKey({
      name: 'coffeeCreatedByFk',
      columns: [table.createdBy],
      foreignColumns: [user.id],
    }).onDelete('set null'),
  ],
)

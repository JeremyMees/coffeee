import type { z } from 'zod/mini'
import type { userRoles } from '../utils/users'
import type { userChangesSchema } from '../utils/schemas'

export type UserRole = (typeof userRoles)[number]

export type UserChanges = z.output<typeof userChangesSchema>

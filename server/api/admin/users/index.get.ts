import { defineEventHandler } from 'h3'
import { useDb } from '#server/utils/db'
import { requireAdmin } from '#server/utils/session'
import { listUsers } from '#server/utils/users'

export default defineEventHandler(async event => {
  await requireAdmin(event)

  return listUsers(useDb())
})

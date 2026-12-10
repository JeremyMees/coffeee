import { createError, defineEventHandler, getRouterParam } from 'h3'
import { userChangesSchema } from '#shared/utils/schemas'
import { useDb } from '#server/utils/db'
import { requireAdmin } from '#server/utils/session'
import { changeUser } from '#server/utils/users'
import { readValidBody } from '#server/utils/validation'

export default defineEventHandler(async event => {
  const admin = await requireAdmin(event)
  const changes = await readValidBody(event, userChangesSchema)
  const result = await changeUser(useDb(), {
    userId: getRouterParam(event, 'userId')!,
    adminId: admin.id,
    changes,
  })

  if (result.outcome === 'self') {
    throw createError({
      statusCode: 409,
      statusMessage: 'Ask another admin to change your own account',
    })
  }

  if (result.outcome === 'notFound') {
    throw createError({ statusCode: 404, statusMessage: 'User not found' })
  }

  return result.user
})

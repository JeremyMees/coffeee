import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUnreadNotifications } from '~/queries/notifications'
import { markNotificationsRead } from '#server/utils/notifications'
import type { Member } from '#test/support/types'
import { useUnreadRefresh } from '#imports'
import { fakeWorker, forgetWorker, runOn } from '../fixtures'
import { database, scenario, signIn } from '../server'

let sarah: Member
let tom: Member

beforeEach(async () => {
  sarah = await scenario.member('Sarah')
  tom = await scenario.member('Tom')
  await scenario.joinShelf(tom, sarah.shelf)
  await markNotificationsRead(await database(), sarah.id)
  await scenario.coffee(sarah.shelf, {}, tom)
  await signIn(sarah)
})

afterEach(() => {
  forgetWorker()
})

describe('useUnreadRefresh', () => {
  it('refreshes the unread count as soon as a push arrives', async () => {
    const worker = fakeWorker()
    const { data, suspense } = await runOn('/', () => {
      useUnreadRefresh()

      return useUnreadNotifications()
    })
    await suspense()
    expect(data.value).toEqual({ unread: 1 })

    await scenario.coffee(sarah.shelf, { name: 'Kii' }, tom)
    worker.pushArrives()

    await vi.waitFor(() => expect(data.value).toEqual({ unread: 2 }))
  })
})

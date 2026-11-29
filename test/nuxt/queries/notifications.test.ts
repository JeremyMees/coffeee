import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useQueryClient } from '@tanstack/vue-query'
import {
  useNotificationEmails,
  useNotificationEmailsUpdate,
  useNotificationPushes,
  useNotificationPushesUpdate,
  useNotifications,
  useNotificationsRead,
  useUnreadNotifications,
} from '~/queries/notifications'
import {
  countUnreadNotifications,
  listEmailedKinds,
  listPushedKinds,
  markNotificationsRead,
  setEmailedKinds,
  setPushedKinds,
} from '#server/utils/notifications'
import type { Member } from '#test/support/types'
import { queryKeys } from '#imports'
import { isFetching, runOn, showApp } from '../fixtures'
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

describe('useNotifications', () => {
  it('fetches the notifications, newest first', async () => {
    const { data, suspense } = await runOn('/', useNotifications)

    await suspense()

    expect(
      data.value?.map(found => ({
        kind: found.kind,
        actor: found.actor,
        shelf: found.shelf,
        coffee: found.coffee,
        read: found.readAt !== null,
      })),
    ).toEqual([
      {
        kind: 'coffeeAdded',
        actor: 'Tom',
        shelf: "Sarah's shelf",
        coffee: 'Ayele Fulasa',
        read: false,
      },
      {
        kind: 'memberJoined',
        actor: 'Tom',
        shelf: "Sarah's shelf",
        coffee: null,
        read: true,
      },
    ])
  })
})

describe('useUnreadNotifications', () => {
  it('fetches how many are unread', async () => {
    const { data, suspense } = await runOn('/', useUnreadNotifications)

    await suspense()

    expect(data.value).toEqual({ unread: 1 })
  })

  describe('while the app is open', () => {
    const fiveMinutes = 5 * 60 * 1000

    afterEach(() => {
      vi.useRealTimers()
      vi.restoreAllMocks()
    })

    function unreadCount() {
      return runOn('/', () => ({
        unread: useUnreadNotifications(),
        client: useQueryClient(),
      }))
    }

    it('refreshes when the app comes back into view', async () => {
      const { unread, client } = await unreadCount()
      await unread.suspense()
      showApp('hidden')
      client.setQueryData(queryKeys.unreadNotifications(), unread.data.value, {
        updatedAt: Date.now() - fiveMinutes,
      })
      await scenario.coffee(sarah.shelf, { name: 'Kii' }, tom)

      showApp('visible')

      await vi.waitFor(() => expect(unread.data.value).toEqual({ unread: 2 }))
    })

    it('refreshes every five minutes while the app is in view', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      const { unread } = await unreadCount()
      await unread.suspense()
      await scenario.coffee(sarah.shelf, { name: 'Kii' }, tom)

      vi.advanceTimersByTime(fiveMinutes - 1000)
      expect(isFetching(queryKeys.unreadNotifications())).toBe(false)

      vi.advanceTimersByTime(1000)

      await vi.waitFor(() => expect(unread.data.value).toEqual({ unread: 2 }))
    })

    it('stops refreshing while the app is out of view', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      const { unread } = await unreadCount()
      await unread.suspense()
      showApp('hidden')
      await scenario.coffee(sarah.shelf, { name: 'Kii' }, tom)

      vi.advanceTimersByTime(fiveMinutes * 3)

      expect(isFetching(queryKeys.unreadNotifications())).toBe(false)
      await flushPromises()
      expect(unread.data.value).toEqual({ unread: 1 })
    })
  })
})

describe('useNotificationsRead', () => {
  it('marks them read and clears the unread count', async () => {
    const { result, client } = await runOn('/', () => ({
      result: useNotificationsRead(),
      client: useQueryClient(),
    }))

    await result.mutateAsync()

    expect(await countUnreadNotifications(await database(), sarah.id)).toBe(0)
    expect(client.getQueryData(queryKeys.unreadNotifications())).toEqual({
      unread: 0,
    })
  })
})

describe('useNotificationEmails', () => {
  it('fetches which notifications are emailed', async () => {
    await setEmailedKinds(await database(), {
      userId: sarah.id,
      emailed: ['bagFinished'],
    })
    const { data, suspense } = await runOn('/', useNotificationEmails)

    await suspense()

    expect(data.value).toEqual({ emailed: ['bagFinished'] })
  })
})

describe('useNotificationEmailsUpdate', () => {
  it('saves which notifications are emailed and keeps the answer', async () => {
    const { result, client } = await runOn('/', () => ({
      result: useNotificationEmailsUpdate(),
      client: useQueryClient(),
    }))

    await result.mutateAsync(['coffeeAdded', 'memberJoined'])

    expect(
      (await listEmailedKinds(await database(), sarah.id)).toSorted(),
    ).toEqual(['coffeeAdded', 'memberJoined'])
    expect(client.getQueryData(queryKeys.notificationEmails())).toEqual({
      emailed: ['coffeeAdded', 'memberJoined'],
    })
  })
})

describe('useNotificationPushes', () => {
  it('fetches which notifications are pushed', async () => {
    await setPushedKinds(await database(), {
      userId: sarah.id,
      pushed: ['invited', 'memberLeft'],
    })
    const { data, suspense } = await runOn('/', useNotificationPushes)

    await suspense()

    expect(data.value).toEqual({ pushed: ['invited', 'memberLeft'] })
  })
})

describe('useNotificationPushesUpdate', () => {
  it('saves which notifications are pushed and keeps the answer', async () => {
    const { result, client } = await runOn('/', () => ({
      result: useNotificationPushesUpdate(),
      client: useQueryClient(),
    }))

    await result.mutateAsync(['bagFinished'])

    expect(await listPushedKinds(await database(), sarah.id)).toEqual([
      'bagFinished',
    ])
    expect(client.getQueryData(queryKeys.notificationPushes())).toEqual({
      pushed: ['bagFinished'],
    })
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'
import {
  clearError,
  queryKeys,
  saveSignedInUser,
  sessionChecked,
  savedSignedInUser,
  shelfPath,
  useCurrentUser,
  useError,
  useRouter,
} from '#imports'
import type { Member } from '#test/support/types'
import { testUser } from '#test/fixtures/users'
import {
  appQueryClient,
  currentPath,
  saveOnDevice,
  savedOnDevice,
} from '../fixtures'
import {
  failRequest,
  holdRequest,
  requestsTo,
  scenario,
  signIn,
} from '../server'

const { reloadNuxtApp } = vi.hoisted(() => ({ reloadNuxtApp: vi.fn() }))

mockNuxtImport('reloadNuxtApp', () => reloadNuxtApp)

beforeEach(() => {
  useCurrentUser().value = null
})

describe('signed-out visitors', () => {
  it('are sent from the home page to the welcome page', async () => {
    await mountSuspended(App, { route: '/' })

    expect(currentPath()).toBe('/welcome')
  })

  it('are sent to sign in and brought back to the page they asked for', async () => {
    await mountSuspended(App, { route: '/admin/invites' })

    expect(useRouter().currentRoute.value.fullPath).toBe(
      '/sign-in?redirect=/admin/invites',
    )
  })

  it.each(['/?add=coffee', '/notifications'])(
    'are brought back to the %s shortcut after signing in',
    async route => {
      await mountSuspended(App, { route })

      const current = useRouter().currentRoute.value

      expect(current.path).toBe('/sign-in')
      expect(current.query.redirect).toBe(route)
    },
  )

  it('lose what was saved on this device once the session is refused', async () => {
    await saveOnDevice(testUser().id, [[['me', 'stats'], { bags: 12 }]])

    await mountSuspended(App, { route: '/notifications' })

    await expect.poll(() => savedOnDevice(testUser().id)).toBeUndefined()
  })

  it.each(['/sign-up', '/forgot-password', '/reset-password?token=t'])(
    'can open %s without signing in',
    async route => {
      await mountSuspended(App, { route })

      expect(useRouter().currentRoute.value.fullPath).toBe(route)
    },
  )
})

describe('signed-in visitors', () => {
  beforeEach(() => {
    useCurrentUser().value = testUser()
  })

  it.each([
    '/welcome',
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password?token=t',
  ])('are sent from %s into the app', async route => {
    await mountSuspended(App, { route })

    expect(currentPath()).toMatch(/^\/shelves\//)
  })

  it('see what they saved on this device as soon as the app opens', async () => {
    await saveOnDevice(testUser().id, [[['me', 'stats'], { bags: 12 }]])

    await mountSuspended(App, { route: '/notifications' })

    expect(appQueryClient().getQueryData(['me', 'stats'])).toEqual({
      bags: 12,
    })
  })

  it('are sent to the page sign in was asked to return to', async () => {
    await mountSuspended(App, { route: '/sign-in?redirect=/notifications' })

    expect(currentPath()).toBe('/notifications')
  })

  it.each(['/sign-up', '//evil.example'])(
    'are sent home instead of to %s',
    async redirect => {
      await mountSuspended(App, { route: `/sign-in?redirect=${redirect}` })

      expect(currentPath()).toMatch(/^\/shelves\//)
    },
  )
})

describe('a user saved on this device', () => {
  let sarah: Member
  let visits = 0

  function openNotifications() {
    visits += 1

    return mountSuspended(App, { route: `/notifications?visit=${visits}` })
  }

  beforeEach(async () => {
    clearError()
    sarah = await scenario.member('Sarah')
    await signIn(sarah)
    await saveSignedInUser(useCurrentUser().value!)
    useCurrentUser().value = null
  })

  it('opens the app at once while the session is checked behind it', async () => {
    const asked = requestsTo('GET', '/api/me')
    const check = holdRequest('GET', '/api/me')

    await openNotifications()

    expect(currentPath()).toBe('/notifications')
    expect(useCurrentUser().value?.id).toBe(sarah.id)
    await vi.waitFor(() => expect(requestsTo('GET', '/api/me')).toBe(asked + 1))

    check.release()
    await sessionChecked()
  })

  it('opens sign-in and forgets the device data once the session is refused', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]])
    failRequest('GET', '/api/me', { status: 401, message: 'Sign in first' })

    await openNotifications()

    await vi.waitFor(() => expect(currentPath()).toBe('/sign-in'))
    expect(useRouter().currentRoute.value.query.redirect).toBe(
      `/notifications?visit=${visits}`,
    )
    expect(useCurrentUser().value).toBeNull()
    expect(await savedSignedInUser()).toBeUndefined()
    expect(await savedOnDevice(sarah.id)).toBeUndefined()
  })

  it('stays signed in when the check cannot reach the server', async () => {
    failRequest('GET', '/api/me', { status: 503, message: 'Offline' })

    await openNotifications()
    await sessionChecked()

    expect(currentPath()).toBe('/notifications')
    expect(useCurrentUser().value?.id).toBe(sarah.id)
    expect(await savedSignedInUser()).toMatchObject({ id: sarah.id })
  })

  it('is not trusted on the sign-in page', async () => {
    failRequest('GET', '/api/me', { status: 401, message: 'Sign in first' })

    await mountSuspended(App, { route: '/sign-in' })

    expect(currentPath()).toBe('/sign-in')
  })

  it('opens a shelf joined on another device once the session is checked', async () => {
    const saved = await savedSignedInUser()
    await saveSignedInUser({ ...saved!, shelves: [] })

    await mountSuspended(App, { route: shelfPath(sarah.shelf) })

    expect(useError().value).toBeUndefined()
    expect(currentPath()).toBe(shelfPath(sarah.shelf))
  })

  it('forgets the data of a shelf left on another device', async () => {
    const saved = await savedSignedInUser()
    const left = { id: 'left', name: 'Left', ownerId: 'someone' }
    await saveSignedInUser({ ...saved!, shelves: [...saved!.shelves, left] })
    await saveOnDevice(sarah.id, [[queryKeys.stock('left'), []]])

    await openNotifications()

    await vi.waitFor(() =>
      expect(useCurrentUser().value?.shelves).toHaveLength(1),
    )
    expect(appQueryClient().getQueryData(queryKeys.stock('left'))).toBe(
      undefined,
    )
  })

  it('makes way for someone else who signed in on this device', async () => {
    await saveSignedInUser(testUser())
    await saveOnDevice(testUser().id, [[['me', 'stats'], { bags: 12 }]])

    await openNotifications()

    await sessionChecked()

    expect(reloadNuxtApp).toHaveBeenCalledWith({
      force: true,
      persistState: false,
    })
    expect(await savedSignedInUser()).toMatchObject({ id: sarah.id })
    expect(appQueryClient().getQueryData(['me', 'stats'])).toBeUndefined()
    expect(await savedOnDevice(testUser().id)).toBeUndefined()
  })
})

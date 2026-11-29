import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'
import { useCurrentUser, useRouter } from '#imports'
import { testUser } from '#test/fixtures/users'
import { currentPath } from '../fixtures'

beforeEach(() => {
  useCurrentUser().value = null
})

describe('signed-out visitors', () => {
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
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password?token=t',
  ])('are sent from %s into the app', async route => {
    await mountSuspended(App, { route })

    expect(currentPath()).toMatch(/^\/shelves\//)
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

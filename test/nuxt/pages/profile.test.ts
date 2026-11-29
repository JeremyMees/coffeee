import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'
import { eq } from 'drizzle-orm'
import { user } from '#server/db/schemas'
import { useRouter } from '#imports'
import { byTestId, forgetInstall, onDevice, tid } from '../fixtures'
import { database, failRequest, holdRequest, scenario, signIn } from '../server'
import { server } from '#test/nuxt/server-state'

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn() }))

mockNuxtImport('authClient', () => ({ signOut }))

beforeEach(async () => {
  forgetInstall()
  await signIn(await scenario.member('Sarah'))
})

describe('profile page', () => {
  it('shows who is signed in', async () => {
    const page = await mountSuspended(App, { route: '/profile' })

    expect(page.get(tid('page-title')).text()).toBe('Profile')
    expect(
      (page.get(tid('profile-name-input')).element as HTMLInputElement).value,
    ).toBe('Sarah')
    expect(page.find(tid('profile-name')).exists()).toBe(false)
    expect(page.get(tid('profile-email')).text()).toMatch(
      /^sarah-.+@example\.com$/,
    )
  })

  it('offers to install Coffeee on an iPhone', async () => {
    onDevice('iPhone')

    const page = await mountSuspended(App, { route: '/profile' })

    expect(page.find(tid('profile-install', 'install-steps')).exists()).toBe(
      true,
    )

    vi.restoreAllMocks()
  })

  it('keeps the admin tools off the profile, even for admins', async () => {
    await signIn(await scenario.member('Jeremy', { role: 'admin' }))

    const page = await mountSuspended(App, { route: '/profile' })

    expect(page.find(tid('profile-invites')).exists()).toBe(false)
    expect(page.find(tid('profile-brew-methods')).exists()).toBe(false)
    expect(page.find(tid('sign-out')).exists()).toBe(true)
  })

  it('links admins to the admin pages for when the sidebar is hidden', async () => {
    await signIn(await scenario.member('Jeremy', { role: 'admin' }))

    const page = await mountSuspended(App, { route: '/profile' })

    expect(page.get(tid('profile-admin')).attributes('href')).toBe('/admin')
  })

  it('drops the admin link as soon as the admin role is removed', async () => {
    const jeremy = await scenario.member('Jeremy', { role: 'admin' })
    await signIn(jeremy)
    const db = await database()
    await db.update(user).set({ role: 'user' }).where(eq(user.id, jeremy.id))

    const page = await mountSuspended(App, { route: '/profile' })

    await vi.waitFor(() =>
      expect(page.find(tid('profile-admin')).exists()).toBe(false),
    )
  })

  it('keeps the admin link from everyone else', async () => {
    const page = await mountSuspended(App, { route: '/profile' })

    expect(page.find(tid('profile-admin')).exists()).toBe(false)
  })

  it('forgets the pages cached for offline use when signing out', async () => {
    const caches = { delete: vi.fn() }
    vi.stubGlobal('caches', caches)

    signOut.mockImplementationOnce(async () => {
      server.cookie = undefined
    })
    const page = await mountSuspended(App, { route: '/profile' })

    await page.get(tid('sign-out')).trigger('click')

    await vi.waitFor(() => expect(caches.delete).toHaveBeenCalledWith('pages'))

    vi.unstubAllGlobals()
  })

  it('signs out and goes to the sign-in page', async () => {
    signOut.mockImplementationOnce(async () => {
      server.cookie = undefined
    })
    const page = await mountSuspended(App, { route: '/profile' })

    await page.get(tid('sign-out')).trigger('click')

    await vi.waitFor(() => {
      expect(signOut).toHaveBeenCalled()
      expect(useRouter().currentRoute.value.path).toBe('/sign-in')
    })
  })

  it('keeps deleting the account on its own tab', async () => {
    const page = await mountSuspended(App, { route: '/profile' })

    expect(page.get(tid('sign-out')).isVisible()).toBe(true)
    expect(page.get(tid('delete-account-open')).isVisible()).toBe(false)

    const danger = await mountSuspended(App, { route: '/profile?tab=danger' })

    expect(danger.get(tid('delete-account-open')).isVisible()).toBe(true)
    expect(danger.get(tid('sign-out')).isVisible()).toBe(false)
  })

  it('keeps the email settings on a notifications tab', async () => {
    const page = await mountSuspended(App, {
      route: '/profile?tab=notifications',
    })
    await vi.waitFor(() =>
      expect(page.find(tid('notification-email-invited')).exists()).toBe(true),
    )

    expect(page.get(tid('notification-email-invited')).isVisible()).toBe(true)
    expect(page.get(tid('push-switch')).isVisible()).toBe(true)
    expect(page.get(tid('sign-out')).isVisible()).toBe(false)
  })

  it('asks before deleting the account', async () => {
    const page = await mountSuspended(App, {
      route: '/profile?tab=danger',
      attachTo: document.body,
    })

    await page.get(tid('delete-account-open')).trigger('click')

    await vi.waitFor(() =>
      expect(byTestId('confirm-dialog-title')?.textContent).toContain(
        'Delete your account?',
      ),
    )
    page.unmount()
  })

  it('opens straight away while the stats and email settings load', async () => {
    const holds = [
      holdRequest('GET', '/api/me/stats'),
      holdRequest('GET', '/api/me/notifications/emails'),
    ]

    const page = await mountSuspended(App, { route: '/profile' })

    expect(
      (page.get(tid('profile-name-input')).element as HTMLInputElement).value,
    ).toBe('Sarah')
    expect(page.find(tid('profile-stats-skeleton')).exists()).toBe(true)
    expect(page.find(tid('profile-notification-kinds-skeleton')).exists()).toBe(
      true,
    )

    for (const hold of holds) hold.release()

    await vi.waitFor(() => {
      expect(page.find(tid('stats-bags')).exists()).toBe(true)
      expect(page.find(tid('notification-email-invited')).exists()).toBe(true)
    })
  })

  it('keeps the email settings working when the stats fail to load', async () => {
    failRequest('GET', '/api/me/stats', { status: 500, message: 'Nope' })

    const page = await mountSuspended(App, { route: '/profile' })

    await vi.waitFor(() => {
      expect(page.find(tid('profile-stats-error')).exists()).toBe(true)
      expect(page.find(tid('notification-email-invited')).exists()).toBe(true)
    })
    expect(page.find(tid('sign-out')).exists()).toBe(true)
  })
})

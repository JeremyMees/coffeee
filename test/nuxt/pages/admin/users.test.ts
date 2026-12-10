import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { eq } from 'drizzle-orm'
import App from '~/app.vue'
import { shelfPath, useRouter } from '#imports'
import { user } from '#server/db/schemas'
import type { Member } from '#test/support/types'
import { tid } from '../../fixtures'
import {
  database,
  failRequest,
  holdRequest,
  scenario,
  signIn,
} from '../../server'

let jeremy: Member
let tom: Member

beforeEach(async () => {
  jeremy = await scenario.member('Jeremy', { role: 'admin' })
  tom = await scenario.member('Tom')
  await signIn(jeremy)
})

const usersPath = '/api/admin/users'

function visitUsers() {
  return mountSuspended(App, { route: '/admin/users' })
}

async function openUsers() {
  const page = await visitUsers()
  await vi.waitFor(() =>
    expect(page.find(tid('users-list')).exists()).toBe(true),
  )

  return page
}

async function stored(member: Member) {
  const db = await database()
  const [found] = await db
    .select({ role: user.role, banned: user.banned })
    .from(user)
    .where(eq(user.id, member.id))

  return found
}

function rowOf(page: Awaited<ReturnType<typeof visitUsers>>, name: string) {
  return page
    .findAll(tid('user'))
    .find(row => row.get(tid('user-name')).text() === name)!
}

describe('admin users page', () => {
  it('sends someone who is not an admin back home', async () => {
    await signIn(tom)

    await visitUsers()

    expect(useRouter().currentRoute.value.path).toBe(shelfPath(tom.shelf))
  })

  it('lists everyone with their email and role, and leads back to the admin page', async () => {
    const page = await openUsers()

    expect(page.get(tid('page-title')).text()).toBe('Users')
    expect(page.findAll(tid('user-name')).map(name => name.text())).toEqual([
      'Jeremy',
      'Tom',
    ])
    expect(rowOf(page, 'Tom').get(tid('user-details')).text()).toContain(
      tom.email,
    )
    expect(rowOf(page, 'Jeremy').find(tid('user-admin')).exists()).toBe(true)
    expect(rowOf(page, 'Tom').find(tid('user-admin')).exists()).toBe(false)
    expect(page.get(tid('admin-back')).attributes('href')).toBe('/admin')
  })

  it('keeps the actions off your own row', async () => {
    const page = await openUsers()

    expect(rowOf(page, 'Jeremy').find(tid('admin-user-pause')).exists()).toBe(
      false,
    )
    expect(rowOf(page, 'Jeremy').text()).toContain('(you)')
  })

  it('pauses someone and unpauses them again', async () => {
    const page = await openUsers()

    await rowOf(page, 'Tom').get(tid('admin-user-pause')).trigger('click')

    await vi.waitFor(() =>
      expect(rowOf(page, 'Tom').find(tid('user-paused')).exists()).toBe(true),
    )
    expect(await stored(tom)).toEqual({ role: 'user', banned: true })

    await rowOf(page, 'Tom').get(tid('admin-user-pause')).trigger('click')

    await vi.waitFor(() =>
      expect(rowOf(page, 'Tom').find(tid('user-paused')).exists()).toBe(false),
    )
    expect(await stored(tom)).toEqual({ role: 'user', banned: false })
  })

  it('makes someone an admin', async () => {
    const page = await openUsers()

    await rowOf(page, 'Tom').get(tid('admin-user-role')).trigger('click')

    await vi.waitFor(() =>
      expect(rowOf(page, 'Tom').find(tid('user-admin')).exists()).toBe(true),
    )
    expect(await stored(tom)).toEqual({ role: 'admin', banned: false })
  })

  it('says why a change failed', async () => {
    const page = await openUsers()
    failRequest('PATCH', `${usersPath}/${tom.id}`, {
      status: 409,
      message: 'Ask another admin to change your own account',
    })

    await rowOf(page, 'Tom').get(tid('admin-user-pause')).trigger('click')

    await vi.waitFor(() =>
      expect(page.get(tid('user-change-error')).text()).toBe(
        'Ask another admin to change your own account',
      ),
    )
  })

  it('shows the page and a skeleton while the users load', async () => {
    const hold = holdRequest('GET', usersPath)

    const page = await visitUsers()

    expect(page.get(tid('page-title')).text()).toBe('Users')
    expect(page.find(tid('users-skeleton')).exists()).toBe(true)

    hold.release()

    await vi.waitFor(() =>
      expect(page.find(tid('users-list')).exists()).toBe(true),
    )
    expect(page.find(tid('users-skeleton')).exists()).toBe(false)
  })

  it('shows an error with a retry when the users fail to load', async () => {
    const lift = failRequest('GET', usersPath, { status: 500, message: 'Nope' })

    const page = await visitUsers()
    await vi.waitFor(() =>
      expect(page.find(tid('users-error')).exists()).toBe(true),
    )

    lift()
    await page.get(tid('users-retry')).trigger('click')

    await vi.waitFor(() =>
      expect(page.find(tid('users-list')).exists()).toBe(true),
    )
  })
})

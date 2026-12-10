import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import AdminUserActions from '~/components/molecules/AdminUserActions.vue'
import type { UserRole } from '#shared/types/users'
import { allByTestId, byTestId, click, tid } from '../../fixtures'

const tom: { name: string; role: UserRole; paused: boolean } = {
  name: 'Tom',
  role: 'user',
  paused: false,
}

function mountActions(user = tom, busy = false) {
  return mountSuspended(AdminUserActions, {
    props: { user, busy },
    attachTo: document.body,
  })
}

describe('AdminUserActions', () => {
  it('offers to make a user an admin and to pause them', async () => {
    const actions = await mountActions()

    expect(actions.get(tid('admin-user-role')).text()).toBe('Make admin')
    expect(actions.get(tid('admin-user-pause')).text()).toBe('Pause')
    expect(actions.get(tid('admin-user-pause')).attributes('aria-label')).toBe(
      'Pause: Tom',
    )
    expect(actions.get(tid('admin-user-menu')).attributes('aria-label')).toBe(
      'Actions for Tom',
    )
    actions.unmount()
  })

  it('offers to make an admin a user again and to unpause them', async () => {
    const actions = await mountActions({ ...tom, role: 'admin', paused: true })

    expect(actions.get(tid('admin-user-role')).text()).toBe('Make user')
    expect(actions.get(tid('admin-user-pause')).text()).toBe('Unpause')
    actions.unmount()
  })

  it('asks for the change from the buttons', async () => {
    const actions = await mountActions()

    await actions.get(tid('admin-user-role')).trigger('click')
    await actions.get(tid('admin-user-pause')).trigger('click')

    expect(actions.emitted('change')).toEqual([
      [{ role: 'admin' }],
      [{ paused: true }],
    ])
    actions.unmount()
  })

  it('holds the buttons while a change is on its way', async () => {
    const actions = await mountActions(tom, true)

    expect(
      actions.get(tid('admin-user-pause')).attributes('disabled'),
    ).toBeDefined()
    actions.unmount()
  })

  it('collects both actions in one menu for small screens', async () => {
    const actions = await mountActions()

    await actions.get(tid('admin-user-menu')).trigger('keydown', {
      key: 'Enter',
    })
    await flushPromises()

    expect(
      allByTestId('admin-user-menu-content')[0]!.querySelectorAll(
        '[role="menuitem"]',
      ),
    ).toHaveLength(2)

    await click('admin-user-menu-pause')

    expect(actions.emitted('change')).toEqual([[{ paused: true }]])
    expect(byTestId('admin-user-menu-content')).toBeNull()
    actions.unmount()
  })
})

import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'
import { tid } from '../fixtures'

describe('welcome page', () => {
  it('explains what Coffeee is without asking for a password', async () => {
    const page = await mountSuspended(App, { route: '/welcome' })

    expect(page.get(tid('welcome-title')).text()).toBe('coffeee')
    expect(page.findAll(`${tid('welcome-features')} li`)).toHaveLength(4)
    expect(page.get(tid('welcome-invite')).text()).toContain('invite')
    expect(page.find('input[type="password"]').exists()).toBe(false)
  })

  it('leads to sign in and sign up', async () => {
    const page = await mountSuspended(App, { route: '/welcome' })

    expect(page.get(tid('welcome-sign-in')).attributes('href')).toBe('/sign-in')
    expect(page.get(tid('welcome-sign-up')).attributes('href')).toBe('/sign-up')
  })

  it('says what it keeps about visitors', async () => {
    const page = await mountSuspended(App, { route: '/welcome' })

    expect(page.get(tid('welcome-privacy')).text()).toContain('No ads')
  })
})

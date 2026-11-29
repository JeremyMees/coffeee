import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'
import { useNuxtApp, useRuntimeConfig } from '#imports'

function previewImage() {
  return document.head
    .querySelector('meta[property="og:image"]')
    ?.getAttribute('content')
}

afterEach(() => {
  delete useNuxtApp().payload.prerenderedAt
  useRuntimeConfig().public.siteUrl = ''
})

describe('the share preview', () => {
  it('takes its image from the host serving the page', async () => {
    await mountSuspended(App, { route: '/sign-in' })

    await vi.waitFor(() =>
      expect(previewImage()).toBe(`${window.location.origin}/og-image.png`),
    )
  })

  it('takes its image from the deployment on a page built ahead of time', async () => {
    useNuxtApp().payload.prerenderedAt = Date.now()
    useRuntimeConfig().public.siteUrl = 'https://www.coffeee.app'

    await mountSuspended(App, { route: '/sign-in' })

    await vi.waitFor(() =>
      expect(previewImage()).toBe('https://www.coffeee.app/og-image.png'),
    )
  })
})

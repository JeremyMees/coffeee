import { afterEach, describe, expect, it } from 'vitest'
import { useHydrated } from '#imports'

afterEach(() => {
  useNuxtApp().isHydrating = false
  delete useNuxtApp().payload.serverRendered
})

describe('useHydrated', () => {
  it('is hydrated straight away once the app finished hydrating', () => {
    expect(useHydrated().value).toBe(true)
  })

  it('waits for a server-rendered page to finish hydrating', async () => {
    const nuxtApp = useNuxtApp()
    nuxtApp.isHydrating = true
    nuxtApp.payload.serverRendered = true

    const hydrated = useHydrated()

    expect(hydrated.value).toBe(false)

    nuxtApp.isHydrating = false
    await nuxtApp.callHook('app:suspense:resolve')

    expect(hydrated.value).toBe(true)
  })

  it('is hydrated straight away while the static app shell starts', () => {
    const nuxtApp = useNuxtApp()
    nuxtApp.isHydrating = true
    nuxtApp.payload.serverRendered = false

    expect(useHydrated().value).toBe(true)
  })
})

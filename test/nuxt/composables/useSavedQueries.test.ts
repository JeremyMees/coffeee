import { afterEach, describe, expect, it } from 'vitest'
import {
  closeSavedQueries,
  forgetAllQueries,
  forgetShelfQueries,
  restoreSavedQueries,
  useNuxtApp,
} from '#imports'
import { testUser } from '#test/fixtures/users'
import { appQueryClient, saveOnDevice, savedOnDevice } from '../fixtures'

const sarah = testUser()

afterEach(() => {
  closeSavedQueries()
  useNuxtApp().isHydrating = false
})

describe('restoreSavedQueries', () => {
  it('puts what the user saved back before the page renders', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]])

    await restoreSavedQueries(sarah)

    expect(appQueryClient().getQueryData(['me', 'stats'])).toEqual({
      bags: 12,
    })
  })

  it('waits for a server-rendered page to hydrate first', async () => {
    const nuxtApp = useNuxtApp()
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]])
    nuxtApp.isHydrating = true

    await restoreSavedQueries(sarah)

    expect(appQueryClient().getQueryData(['me', 'stats'])).toBeUndefined()

    await nuxtApp.hooks.callHook('app:suspense:resolve')

    expect(appQueryClient().getQueryData(['me', 'stats'])).toEqual({
      bags: 12,
    })
  })
})

describe('forgetAllQueries', () => {
  it('forgets every query in the app and on the device', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]])
    appQueryClient().setQueryData(['me', 'notifications'], [])

    await forgetAllQueries()

    expect(appQueryClient().getQueryCache().getAll()).toEqual([])
    expect(await savedOnDevice(sarah.id)).toBeUndefined()
  })
})

describe('forgetShelfQueries', () => {
  it('forgets the queries of one shelf and keeps the rest', async () => {
    const client = appQueryClient()
    client.setQueryData(['shelves', 'work', 'stock'], ['Kiamabara'])
    client.setQueryData(['shelves', 'home', 'stock'], ['Ayele Fulasa'])
    client.setQueryData(['me', 'stats'], { bags: 12 })

    forgetShelfQueries('work')

    expect(client.getQueryData(['shelves', 'work', 'stock'])).toBeUndefined()
    expect(client.getQueryData(['shelves', 'home', 'stock'])).toEqual([
      'Ayele Fulasa',
    ])
    expect(client.getQueryData(['me', 'stats'])).toEqual({ bags: 12 })
  })
})

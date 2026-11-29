import { afterEach, describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/vue-query'
import {
  closeSavedQueries,
  notSaved,
  openSavedQueries,
  savedFor,
  wipeSavedQueries,
} from '#imports'
import { testUser } from '#test/fixtures/users'
import { saveOnDevice, savedOnDevice } from '../fixtures'

const sarah = testUser()
const tom = testUser({ id: 'user-2', name: 'Tom', shelves: [] })

afterEach(closeSavedQueries)

async function reopened(user = sarah, buster = 'test'): Promise<QueryClient> {
  closeSavedQueries()
  const client = new QueryClient()
  await openSavedQueries(client, user, buster)

  return client
}

describe('openSavedQueries', () => {
  it('saves what the user loaded and shows it again when the app reopens', async () => {
    const client = new QueryClient()
    await openSavedQueries(client, sarah, 'test')

    client.setQueryData(['shelves', 'home', 'stock'], ['Ayele Fulasa'])

    await expect
      .poll(() => savedOnDevice(sarah.id), { timeout: 3000 })
      .toEqual([['shelves', 'home', 'stock']])

    const next = await reopened()

    expect(next.getQueryData(['shelves', 'home', 'stock'])).toEqual([
      'Ayele Fulasa',
    ])
  })

  it('never shows one user what another user saved', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]])

    const client = await reopened(tom)

    expect(client.getQueryData(['me', 'stats'])).toBeUndefined()
  })

  it('opens each user once and switches when another user signs in', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]])
    await saveOnDevice(tom.id, [[['me', 'stats'], { bags: 3 }]])
    const client = new QueryClient()

    await openSavedQueries(client, sarah, 'test')
    client.clear()
    await openSavedQueries(client, sarah, 'test')

    expect(client.getQueryData(['me', 'stats'])).toBeUndefined()

    await openSavedQueries(client, tom, 'test')

    expect(client.getQueryData(['me', 'stats'])).toEqual({ bags: 3 })
  })

  it('throws away a query loaded more than 30 days ago', async () => {
    const client = new QueryClient()
    await openSavedQueries(client, sarah, 'test')

    client.setQueryData(
      ['me', 'stats'],
      { bags: 12 },
      {
        updatedAt: Date.now() - savedFor - 1000,
      },
    )
    client.setQueryData(['me', 'notifications'], [])

    await expect
      .poll(() => savedOnDevice(sarah.id), { timeout: 3000 })
      .toEqual([
        ['me', 'stats'],
        ['me', 'notifications'],
      ])

    const next = await reopened()

    expect(next.getQueryData(['me', 'stats'])).toBeUndefined()
    expect(next.getQueryData(['me', 'notifications'])).toEqual([])
  })

  it('throws away everything saved more than 30 days ago', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]], {
      timestamp: Date.now() - savedFor - 1000,
    })

    const client = await reopened()

    expect(client.getQueryData(['me', 'stats'])).toBeUndefined()
  })

  it('throws away what an older shape of the API saved', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]], {
      buster: 'old-shape',
    })

    const client = await reopened(sarah, 'new-shape')

    expect(client.getQueryData(['me', 'stats'])).toBeUndefined()
    expect(await savedOnDevice(sarah.id)).toBeUndefined()
  })

  it('keeps what was saved when the shape of the API is the same', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]], {
      buster: 'same-shape',
    })

    const client = await reopened(sarah, 'same-shape')

    expect(client.getQueryData(['me', 'stats'])).toEqual({ bags: 12 })
  })

  it('leaves out the shelves the user is no longer on', async () => {
    await saveOnDevice(sarah.id, [
      [['shelves', 'home', 'stock'], ['Ayele Fulasa']],
      [['shelves', 'old-flat', 'stock'], ['Kiamabara']],
    ])

    const client = await reopened()

    expect(client.getQueryData(['shelves', 'home', 'stock'])).toEqual([
      'Ayele Fulasa',
    ])
    expect(
      client.getQueryData(['shelves', 'old-flat', 'stock']),
    ).toBeUndefined()
    await expect
      .poll(() => savedOnDevice(sarah.id), { timeout: 3000 })
      .toEqual([['shelves', 'home', 'stock']])
  })

  it('does not save searches, failed queries or queries marked as not saved', async () => {
    const client = new QueryClient()
    await openSavedQueries(client, sarah, 'test')

    await client
      .query({
        queryKey: ['me', 'notifications'],
        queryFn: () => Promise.reject(new Error('offline')),
        retry: false,
      })
      .catch(() => {})
    await client.query({
      queryKey: ['lists', '/api/roasters', 'sq'],
      queryFn: () => [{ id: 'square-mile', name: 'Square Mile' }],
      ...notSaved,
    })
    client.setQueryData(['me', 'stats'], { bags: 12 })

    await expect
      .poll(() => savedOnDevice(sarah.id), { timeout: 3000 })
      .toEqual([['me', 'stats']])
  })

  it('stops saving once closed', async () => {
    const client = new QueryClient()
    await openSavedQueries(client, sarah, 'test')

    closeSavedQueries()
    client.setQueryData(['me', 'stats'], { bags: 12 })
    await new Promise(resolve => setTimeout(resolve, 1500))

    expect(await savedOnDevice(sarah.id)).toBeUndefined()
  })
})

describe('wipeSavedQueries', () => {
  it('removes what every user saved on this device', async () => {
    await saveOnDevice(sarah.id, [[['me', 'stats'], { bags: 12 }]])
    await saveOnDevice(tom.id, [[['me', 'stats'], { bags: 3 }]])

    await wipeSavedQueries()

    expect(await savedOnDevice(sarah.id)).toBeUndefined()
    expect(await savedOnDevice(tom.id)).toBeUndefined()
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  dehydrate,
  QueryClient,
  timeoutManager,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
import { useNuxtApp } from '#imports'
import { runOn, saveOnDevice, savedOnDevice, showApp } from '../fixtures'

function queryClient() {
  return useNuxtApp().vueApp.runWithContext(() => useQueryClient())
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  delete useNuxtApp().payload.vueQuery
})

const oneMinute = 60 * 1000

describe('the vue-query plugin', () => {
  it('retries a failing server twice but never a refused request', () => {
    const retry = queryClient().getDefaultOptions().queries!.retry as (
      failures: number,
      error: unknown,
    ) => boolean

    expect(retry(0, { statusCode: 500 })).toBe(true)
    expect(retry(1, new Error('offline'))).toBe(true)
    expect(retry(2, { statusCode: 500 })).toBe(false)
    expect(retry(0, { statusCode: 404 })).toBe(false)
  })

  it('keeps data fresh for five minutes', () => {
    expect(queryClient().getDefaultOptions().queries!.staleTime).toBe(
      5 * oneMinute,
    )
  })

  it.each([
    [4, 0],
    [6, 1],
  ])(
    'refreshes data fetched %i minutes ago %i times when the app comes back into view',
    async (minutesAgo, refreshes) => {
      const fetched = vi.fn(() => Promise.resolve({ bags: 12 }))
      const stats = await runOn('/', () =>
        useQuery({ queryKey: ['me', 'stats'], queryFn: fetched }),
      )
      await stats.suspense()
      fetched.mockClear()
      showApp('hidden')
      queryClient().setQueryData(
        ['me', 'stats'],
        { bags: 12 },
        {
          updatedAt: Date.now() - minutesAgo * oneMinute,
        },
      )

      showApp('visible')

      await vi.waitFor(() => expect(fetched).toHaveBeenCalledTimes(refreshes))
      expect(stats.isFetching.value).toBe(false)
    },
  )

  it('keeps a query a day in memory so it stays on the device', () => {
    expect(queryClient().getDefaultOptions().queries!.gcTime).toBe(
      24 * 60 * 60 * 1000,
    )
  })

  it.each([
    [
      'query',
      () =>
        queryClient().query({
          queryKey: ['me', 'stats'],
          queryFn: () => Promise.reject({ statusCode: 401 }),
        }),
    ],
    [
      'change',
      () =>
        queryClient()
          .getMutationCache()
          .build(queryClient(), {
            mutationFn: () => Promise.reject({ statusCode: 401 }),
          })
          .execute(undefined),
    ],
  ])(
    'forgets what was saved on this device when a %s is refused for a missing session',
    async (_kind, refused) => {
      await saveOnDevice('user-1', [[['me', 'stats'], { bags: 12 }]])

      await refused().catch(() => {})

      await vi.waitFor(async () =>
        expect(await savedOnDevice('user-1')).toBeUndefined(),
      )
    },
  )

  it('keeps what was saved when a query fails for another reason', async () => {
    await saveOnDevice('user-1', [[['me', 'stats'], { bags: 12 }]])

    await queryClient()
      .query({
        queryKey: ['me', 'stats'],
        queryFn: () => Promise.reject({ statusCode: 403 }),
      })
      .catch(() => {})

    expect(await savedOnDevice('user-1')).toEqual([['me', 'stats']])
  })

  it('forgets the queries of a page once it is rendered', async () => {
    const client = queryClient()
    client.setQueryData(['stock', 'home'], ['Ayele Fulasa'])

    await useNuxtApp().hooks.callHook('app:rendered', {} as never)

    expect(client.getQueryCache().getAll()).toEqual([])
  })

  it('hands only the queries meant for the server render to the page', async () => {
    const nuxtApp = useNuxtApp()
    const client = queryClient()
    await client.query({
      queryKey: ['roaster', 'square-mile'],
      queryFn: () => ({ name: 'Square Mile' }),
      meta: { ssr: true },
    })
    client.setQueryData(['stock', 'home'], ['Ayele Fulasa'])

    await nuxtApp.hooks.callHook('app:rendered', {} as never)

    const handed = nuxtApp.payload.vueQuery as ReturnType<typeof dehydrate>
    expect(handed.queries.map(query => query.queryKey)).toEqual([
      ['roaster', 'square-mile'],
    ])
  })

  it('starts the browser with the queries the server rendered', async () => {
    const nuxtApp = useNuxtApp()
    const server = new QueryClient()
    server.setQueryData(['roaster', 'square-mile'], { name: 'Square Mile' })
    nuxtApp.payload.vueQuery = dehydrate(server)

    await nuxtApp.hooks.callHook('app:created', nuxtApp.vueApp)

    expect(queryClient().getQueryData(['roaster', 'square-mile'])).toEqual({
      name: 'Square Mile',
    })
  })

  it('lets a server exit while query timers are pending', () => {
    const unref = vi.fn()
    vi.stubGlobal(
      'setTimeout',
      vi.fn(() => ({ unref })),
    )
    vi.stubGlobal(
      'setInterval',
      vi.fn(() => ({ unref })),
    )
    vi.stubGlobal('clearTimeout', vi.fn())
    vi.stubGlobal('clearInterval', vi.fn())

    const timeout = timeoutManager.setTimeout(() => {}, 10)
    const interval = timeoutManager.setInterval(() => {}, 10)
    timeoutManager.clearTimeout(timeout)
    timeoutManager.clearInterval(interval)

    expect(unref).toHaveBeenCalledTimes(2)
    expect(clearTimeout).toHaveBeenCalledWith(timeout)
    expect(clearInterval).toHaveBeenCalledWith(interval)
  })
})

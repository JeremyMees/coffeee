import type { DehydratedState, Query, QueryClient } from '@tanstack/vue-query'
import { defaultShouldDehydrateQuery } from '@tanstack/vue-query'
import type {
  PersistedClient,
  Persister,
} from '@tanstack/query-persist-client-core'
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/query-persist-client-core'
import type { UseStore } from 'idb-keyval'
import { clear, createStore, del, get, set } from 'idb-keyval'

const oneMinute = 60 * 1000
const oneDay = 24 * 60 * oneMinute

export const savedFor = 30 * oneDay

export const keptInMemoryFor = oneDay

export const saveDelay = 1000

export const notSaved = { meta: { saved: false }, gcTime: 5 * oneMinute }

const signedInKey = 'signed-in'

let store: UseStore | undefined

function savedQueries() {
  store ??= createStore('coffeee-saved-queries', 'users')

  return store
}

export function saveSignedInUser(user: CurrentUser) {
  const plain: CurrentUser = JSON.parse(JSON.stringify(user))

  return set(signedInKey, plain, savedQueries())
}

export function savedSignedInUser() {
  return get<CurrentUser>(signedInKey, savedQueries())
}

export function isSavedQuery(query: Query) {
  return query.meta?.saved !== false && defaultShouldDehydrateQuery(query)
}

function shelfOf(queryKey: readonly unknown[]) {
  return queryKey[0] === 'shelves' && typeof queryKey[1] === 'string'
    ? queryKey[1]
    : undefined
}

export function stillYours(
  state: DehydratedState,
  shelfIds: string[],
  now = Date.now(),
): DehydratedState {
  return {
    mutations: [],
    queries: state.queries.filter(query => {
      const shelfId = shelfOf(query.queryKey)

      return (
        now - query.state.dataUpdatedAt <= savedFor &&
        (shelfId === undefined || shelfIds.includes(shelfId))
      )
    }),
  }
}

function devicePersister(userId: string, shelfIds: string[]): Persister {
  return {
    persistClient: client => set(userId, client, savedQueries()),
    restoreClient: async () => {
      const saved = await get<PersistedClient>(userId, savedQueries())

      return (
        saved && {
          ...saved,
          clientState: stillYours(saved.clientState, shelfIds),
        }
      )
    },
    removeClient: () => del(userId, savedQueries()),
  }
}

interface Session {
  userId: string
  ready: Promise<void>
  stop: () => void
}

let session: Session | undefined

export function openSavedQueries(
  queryClient: QueryClient,
  user: Pick<CurrentUser, 'id' | 'shelves'>,
  buster: string,
) {
  if (session?.userId === user.id) return session.ready

  closeSavedQueries()

  const persister = devicePersister(
    user.id,
    user.shelves.map(shelf => shelf.id),
  )
  let stopped = false
  let pending: ReturnType<typeof setTimeout> | undefined
  let unsubscribe = () => {}

  function save() {
    pending = undefined
    persistQueryClientSave({
      queryClient,
      persister,
      buster,
      dehydrateOptions: {
        shouldDehydrateQuery: isSavedQuery,
        shouldDehydrateMutation: () => false,
      },
    }).catch(caught => console.error('Could not save the queries', caught))
  }

  function saveSoon() {
    pending ??= setTimeout(save, saveDelay)
  }

  const ready = persistQueryClientRestore({
    queryClient,
    persister,
    buster,
    maxAge: savedFor,
  })
    .catch(caught => console.error('Could not restore the queries', caught))
    .then(async () => {
      if (stopped) return

      await queryClient.invalidateQueries({ refetchType: 'none' })

      unsubscribe = queryClient.getQueryCache().subscribe(event => {
        if (['added', 'removed', 'updated'].includes(event.type)) saveSoon()
      })
      saveSoon()
    })

  session = {
    userId: user.id,
    ready,
    stop: () => {
      stopped = true
      clearTimeout(pending)
      unsubscribe()
    },
  }

  return ready
}

export function closeSavedQueries() {
  session?.stop()
  session = undefined
}

export async function wipeSavedQueries() {
  closeSavedQueries()
  await clear(savedQueries())
}

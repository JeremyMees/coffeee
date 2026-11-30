import type { RouteLocationRaw } from 'vue-router'

export function useCurrentUser() {
  return useState<CurrentUser | null>('current-user', () => null)
}

function statusOf(error: unknown) {
  return (error as { statusCode?: number }).statusCode
}

let sessionCheck: Promise<void> | undefined

async function confirmSession(path: string) {
  const user = useCurrentUser()
  const saved = user.value
  let fresh: CurrentUser

  try {
    fresh = await $fetch('/api/me')
  } catch (caught) {
    if (statusOf(caught) === 401) await forgetCurrentUser(signInFor(path))

    return
  }

  if (saved && fresh.id !== saved.id) {
    await forgetAllQueries()
    await saveSignedInUser(fresh)
    reloadNuxtApp({ force: true, persistState: false })

    return
  }

  if (saved) forgetLeftShelves(saved, fresh)

  user.value = fresh
  await restoreSavedQueries(fresh)
}

function forgetLeftShelves(saved: CurrentUser, fresh: CurrentUser) {
  const kept = new Set(fresh.shelves.map(shelf => shelf.id))

  for (const shelf of saved.shelves) {
    if (!kept.has(shelf.id)) forgetShelfQueries(shelf.id)
  }
}

export function checkSession(path: string) {
  sessionCheck = confirmSession(path)

  return sessionCheck
}

export function sessionChecked() {
  return sessionCheck ?? Promise.resolve()
}

export async function refreshCurrentUser() {
  const user = useCurrentUser()

  try {
    user.value = await $fetch('/api/me', { query: { fresh: true } })
  } catch (caught) {
    if (statusOf(caught) !== 401) throw caught

    await forgetCurrentUser()
  }
}

export async function signOut() {
  await unsubscribeDevice().catch(caught =>
    console.error('Could not remove the push subscription', caught),
  )
  const { authClient } = await import('~/utils/authClient')
  await authClient.signOut()
  await forgetCurrentUser()
}

export async function forgetCurrentUser(signIn: RouteLocationRaw = '/sign-in') {
  const queriesForgotten = forgetAllQueries()

  if ('caches' in window) await caches.delete('pages')

  await forgetDevicePush().catch(caught =>
    console.error('Could not forget the push subscription', caught),
  )

  await clearBadge()

  useCurrentUser().value = null

  await navigateTo(signIn)

  await queriesForgotten
}

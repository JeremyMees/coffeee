export function useCurrentUser() {
  return useState<CurrentUser | null>('current-user', () => null)
}

export async function refreshCurrentUser() {
  const user = useCurrentUser()

  try {
    user.value = await $fetch('/api/me', { query: { fresh: true } })
  } catch (caught) {
    if ((caught as { statusCode?: number }).statusCode !== 401) throw caught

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

export async function forgetCurrentUser() {
  const queriesForgotten = forgetAllQueries()

  if ('caches' in window) await caches.delete('pages')

  await forgetDevicePush().catch(caught =>
    console.error('Could not forget the push subscription', caught),
  )

  await clearBadge()

  useCurrentUser().value = null

  await navigateTo('/sign-in')

  await queriesForgotten
}

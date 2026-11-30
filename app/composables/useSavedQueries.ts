import { useQueryClient } from '@tanstack/vue-query'

function queryClient() {
  return useNuxtApp().vueApp.runWithContext(() => useQueryClient())
}

export function restoreSavedQueries(user: CurrentUser) {
  const nuxtApp = useNuxtApp()
  const client = queryClient()
  const fingerprint = useAppConfig().responseFingerprint
  const restore = () => openSavedQueries(client, user, fingerprint)

  if (!nuxtApp.isHydrating || !nuxtApp.payload.serverRendered) {
    return restore()
  }

  nuxtApp.hooks.hookOnce('app:suspense:resolve', async () => {
    await restore()
  })
}

export async function forgetAllQueries() {
  queryClient().clear()
  await wipeSavedQueries()
}

export function forgetShelfQueries(shelfId: string) {
  queryClient().removeQueries({ queryKey: queryKeys.shelf(shelfId) })
}

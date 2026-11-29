function signedOut(error: unknown) {
  const status = (error as { statusCode?: number }).statusCode

  if (import.meta.client && status === 401) {
    wipeSavedQueries().catch(caught =>
      console.error('Could not wipe the saved queries', caught),
    )
  }

  return null
}

async function currentUser() {
  const user = useCurrentUser()

  user.value ??= await useRequestFetch()('/api/me').catch(signedOut)

  if (import.meta.client && user.value) await restoreSavedQueries(user.value)

  return user.value
}

export default defineNuxtRouteMiddleware(async to => {
  if (isPublicPath(to.path)) {
    if (import.meta.server || !leavesWhenSignedIn(to.path)) return
    if (!(await currentUser())) return

    const target = safeRedirect(to.query.redirect)

    return navigateTo(leavesWhenSignedIn(target) ? '/' : target)
  }

  if (!(await currentUser())) return navigateTo(signInFor(to.fullPath))
})

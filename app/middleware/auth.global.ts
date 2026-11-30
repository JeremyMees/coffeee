function signedOut(error: unknown) {
  const status = (error as { statusCode?: number }).statusCode

  if (status === 401) {
    wipeSavedQueries().catch(caught =>
      console.error('Could not wipe the saved queries', caught),
    )
  }

  return null
}

async function savedUser() {
  return (await savedSignedInUser().catch(() => undefined)) ?? null
}

async function currentUser(path: string, options: { saved: boolean }) {
  const user = useCurrentUser()

  if (!user.value && options.saved) {
    user.value = await savedUser()
    if (user.value) checkSession(path)
  }

  user.value ??= await $fetch('/api/me').catch(signedOut)

  if (user.value) await restoreSavedQueries(user.value)

  return user.value
}

export default defineNuxtRouteMiddleware(async to => {
  if (import.meta.server) return

  if (isPublicPath(to.path)) {
    if (!leavesWhenSignedIn(to.path)) return
    if (!(await currentUser(to.fullPath, { saved: false }))) return

    const target = safeRedirect(to.query.redirect)

    return navigateTo(leavesWhenSignedIn(target) ? '/' : target)
  }

  if (!(await currentUser(to.fullPath, { saved: true }))) {
    return navigateTo(signInFor(to.fullPath))
  }
})

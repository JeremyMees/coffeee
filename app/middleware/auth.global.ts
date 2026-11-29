async function currentUser() {
  const user = useCurrentUser()
  user.value ??= await useRequestFetch()('/api/me').catch(() => null)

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

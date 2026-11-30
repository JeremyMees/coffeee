function shelfOf(shelfId: string) {
  return useCurrentUser().value?.shelves.find(found => found.id === shelfId)
}

export default defineNuxtRouteMiddleware(async to => {
  const param = 'shelfId' in to.params ? to.params.shelfId : undefined

  if (!param || !useCurrentUser().value) return

  const shelfId = idFrom(param)

  let shelf = shelfOf(shelfId)

  if (!shelf) {
    await sessionChecked()
    shelf = shelfOf(shelfId)
  }

  if (!shelf) {
    return abortNavigation(
      createError({
        statusCode: 404,
        statusMessage: 'Shelf not found',
        fatal: true,
      }),
    )
  }

  useLastShelfId().value = shelfId

  const segment = `/shelves/${param}`

  if (segment !== shelfPath(shelf)) {
    return navigateTo(to.fullPath.replace(segment, shelfPath(shelf)), {
      replace: true,
      redirectCode: 301,
    })
  }
})

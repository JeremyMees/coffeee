import { useQueryClient } from '@tanstack/vue-query'

export function useShelfRefresh() {
  const queryClient = useQueryClient()

  usePushArrival(({ shelfId }) => {
    if (!shelfId) return

    queryClient.invalidateQueries({ queryKey: queryKeys.shelf(shelfId) })
  })
}

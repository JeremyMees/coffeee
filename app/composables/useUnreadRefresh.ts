import { useQueryClient } from '@tanstack/vue-query'

export function useUnreadRefresh() {
  const queryClient = useQueryClient()

  usePushArrival(() =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.unreadNotifications(),
    }),
  )
}

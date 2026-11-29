import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

const unreadFallback = 5 * 60 * 1000

export function useNotifications() {
  const request = useRequestFetch()

  return useQuery({
    queryKey: queryKeys.notifications(),
    queryFn: () => request('/api/me/notifications'),
  })
}

export function useUnreadNotifications() {
  const request = useRequestFetch()

  return useQuery({
    queryKey: queryKeys.unreadNotifications(),
    queryFn: () => request('/api/me/notifications/unread'),
    refetchInterval: unreadFallback,
    refetchOnWindowFocus: true,
  })
}

export function useNotificationsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => $fetch('/api/me/notifications/read', { method: 'POST' }),
    onSuccess: () =>
      queryClient.setQueryData(queryKeys.unreadNotifications(), { unread: 0 }),
  })
}

export function useNotificationEmails() {
  const request = useRequestFetch()

  return useQuery({
    queryKey: queryKeys.notificationEmails(),
    queryFn: () => request('/api/me/notifications/emails'),
  })
}

export function useNotificationEmailsUpdate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (emailed: OptionalEmailKind[]) =>
      $fetch('/api/me/notifications/emails', {
        method: 'PUT',
        body: { emailed },
      }),
    onSuccess: saved =>
      queryClient.setQueryData(queryKeys.notificationEmails(), saved),
  })
}

export function useNotificationPushes() {
  const request = useRequestFetch()

  return useQuery({
    queryKey: queryKeys.notificationPushes(),
    queryFn: () => request('/api/me/notifications/pushes'),
  })
}

export function useNotificationPushesUpdate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (pushed: NotificationKind[]) =>
      $fetch('/api/me/notifications/pushes', {
        method: 'PUT',
        body: { pushed },
      }),
    onSuccess: saved =>
      queryClient.setQueryData(queryKeys.notificationPushes(), saved),
  })
}

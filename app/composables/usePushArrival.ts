import { useEventListener } from '@vueuse/core'

export type PushArrival = { shelfId?: string }

export function usePushArrival(handler: (push: PushArrival) => void) {
  const worker =
    import.meta.client && 'serviceWorker' in navigator
      ? navigator.serviceWorker
      : null

  useEventListener(worker, 'message', (event: MessageEvent) => {
    if (event.data?.type === pushArrived) {
      handler({ shelfId: event.data.shelfId ?? undefined })
    }
  })
}

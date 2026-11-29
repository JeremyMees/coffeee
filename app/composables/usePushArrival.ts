import { useEventListener } from '@vueuse/core'

export function usePushArrival(handler: () => void) {
  const worker =
    import.meta.client && 'serviceWorker' in navigator
      ? navigator.serviceWorker
      : null

  useEventListener(worker, 'message', (event: MessageEvent) => {
    if (event.data?.type === pushArrived) handler()
  })
}

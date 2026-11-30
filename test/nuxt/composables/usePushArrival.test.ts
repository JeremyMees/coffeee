import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePushArrival } from '#imports'
import { fakeWorker, forgetWorker, runOn } from '../fixtures'

afterEach(() => {
  forgetWorker()
})

describe('usePushArrival', () => {
  it('hears when the service worker receives a push', async () => {
    const worker = fakeWorker()
    const arrived = vi.fn()
    await runOn('/', () => usePushArrival(arrived))

    worker.pushArrives()

    expect(arrived).toHaveBeenCalledOnce()
  })

  it('says which shelf the push is about', async () => {
    const worker = fakeWorker()
    const arrived = vi.fn()
    await runOn('/', () => usePushArrival(arrived))

    worker.pushArrives('home')
    worker.pushArrives()

    expect(arrived.mock.calls).toEqual([
      [{ shelfId: 'home' }],
      [{ shelfId: undefined }],
    ])
  })

  it('ignores other messages from the service worker', async () => {
    const worker = fakeWorker()
    const arrived = vi.fn()
    await runOn('/', () => usePushArrival(arrived))

    worker.says({ type: 'something-else' })
    worker.says(null)

    expect(arrived).not.toHaveBeenCalled()
  })

  it('does nothing on a browser without service workers', async () => {
    const arrived = vi.fn()

    await runOn('/', () => usePushArrival(arrived))

    expect('serviceWorker' in navigator).toBe(false)
    expect(arrived).not.toHaveBeenCalled()
  })
})

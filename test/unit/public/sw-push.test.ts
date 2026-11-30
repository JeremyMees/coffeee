import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

type Listener = (event: unknown) => void

async function startWorker(windowCount: number) {
  const listeners = new Map<string, Listener>()
  const windows = Array.from({ length: windowCount }, () => ({
    url: 'https://coffeee.test/',
    postMessage: vi.fn(),
  }))
  const self = {
    addEventListener: (name: string, listener: Listener) =>
      listeners.set(name, listener),
    registration: { showNotification: vi.fn(async () => {}) },
    clients: { matchAll: vi.fn(async () => windows) },
    navigator: {},
    location: { origin: 'https://coffeee.test' },
  }
  const source = await readFile(
    new URL('../../../public/sw-push.js', import.meta.url),
    'utf8',
  )

  runInNewContext(source, { self, URL })

  async function push(message: unknown) {
    let work: Promise<unknown> = Promise.resolve()
    listeners.get('push')!({
      data: { json: () => message },
      waitUntil: (promise: Promise<unknown>) => {
        work = promise
      },
    })
    await work
  }

  return { self, windows, push }
}

const message = {
  title: 'Tom added a coffee',
  body: 'Ayele Fulasa',
  path: '/notifications',
  unread: 1,
}

describe('the push service worker', () => {
  it('tells every open window that a push arrived', async () => {
    const worker = await startWorker(2)

    await worker.push(message)

    for (const open of worker.windows) {
      expect(open.postMessage).toHaveBeenCalledWith({ type: 'push-arrived' })
    }
    expect(worker.self.registration.showNotification).toHaveBeenCalledOnce()
  })

  it('tells the windows which shelf the push is about', async () => {
    const worker = await startWorker(1)

    await worker.push({ ...message, shelfId: 'home' })

    expect(worker.windows[0]!.postMessage).toHaveBeenCalledWith({
      type: 'push-arrived',
      shelfId: 'home',
    })
  })

  it('shows the notification when no window is open', async () => {
    const worker = await startWorker(0)

    await worker.push(message)

    expect(worker.self.registration.showNotification).toHaveBeenCalledWith(
      message.title,
      expect.objectContaining({ body: message.body }),
    )
  })
})

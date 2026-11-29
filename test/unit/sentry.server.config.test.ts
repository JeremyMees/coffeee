import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sentry = vi.hoisted(() => ({ init: vi.fn() }))

vi.mock('@sentry/nuxt', () => sentry)

type SentryOptions = {
  dsn?: string
  environment: string
  enabled: boolean
  tracesSampler: (context: {
    name: string
    normalizedRequest?: { url?: string }
    inheritOrSampleWith: (rate: number) => number
  }) => number
}

async function initialise(environment: string | undefined) {
  vi.resetModules()
  sentry.init.mockReset()
  vi.stubEnv('VERCEL_ENV', environment)
  vi.stubEnv('NUXT_PUBLIC_SENTRY_DSN', 'https://key@sentry.example/1')
  await import('../../sentry.server.config')

  return sentry.init.mock.calls[0]![0] as SentryOptions
}

beforeEach(() => {
  sentry.init.mockReset()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the server Sentry setup', () => {
  it('reports errors in production with the DSN from the environment', async () => {
    const options = await initialise('production')

    expect(sentry.init).toHaveBeenCalledOnce()
    expect(options).toMatchObject({
      dsn: 'https://key@sentry.example/1',
      environment: 'production',
      enabled: true,
    })
  })

  it('stays off in development', async () => {
    const options = await initialise(undefined)

    expect(options).toMatchObject({
      environment: 'development',
      enabled: false,
    })
  })

  it('traces a tenth of requests and never the Vercel ping', async () => {
    const { tracesSampler } = await initialise('production')
    const inheritOrSampleWith = (rate: number) => rate

    expect(
      tracesSampler({
        name: 'GET /api/me',
        normalizedRequest: { url: '/api/me' },
        inheritOrSampleWith,
      }),
    ).toBe(0.1)
    expect(
      tracesSampler({ name: 'GET /_vercel/ping', inheritOrSampleWith }),
    ).toBe(0)
  })
})

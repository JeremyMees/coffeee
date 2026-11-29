import { describe, expect, it } from 'vitest'
import { deploymentOrigin } from '#shared/utils/deployment'

describe('deploymentOrigin', () => {
  it('is the address of the Vercel deployment being built', () => {
    expect(deploymentOrigin({ VERCEL_URL: 'coffeee-abc.vercel.app' })).toBe(
      'https://coffeee-abc.vercel.app',
    )
  })

  it('is empty outside Vercel', () => {
    expect(deploymentOrigin({})).toBe('')
  })
})

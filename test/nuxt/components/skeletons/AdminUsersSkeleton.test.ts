import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import AdminUsersSkeleton from '~/components/skeletons/AdminUsersSkeleton.vue'
import { tid } from '../../fixtures'

describe('AdminUsersSkeleton', () => {
  it('stands in for a few users and hides from screen readers', async () => {
    const skeleton = await mountSuspended(AdminUsersSkeleton)

    expect(skeleton.get(tid('users-skeleton')).attributes('aria-hidden')).toBe(
      'true',
    )
    expect(skeleton.findAll('li')).toHaveLength(4)
  })
})

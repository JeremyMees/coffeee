import { describe, expect, it, vi } from 'vitest'
import { savedSignedInUser, useCurrentUser } from '#imports'
import { testUser } from '#test/fixtures/users'

describe('the saved-user plugin', () => {
  it('keeps the signed-in user on this device', async () => {
    useCurrentUser().value = testUser({ name: 'Sarah Mees' })

    await vi.waitFor(async () =>
      expect(await savedSignedInUser()).toEqual(
        testUser({ name: 'Sarah Mees' }),
      ),
    )
  })

  it('keeps a shelf added to the signed-in user', async () => {
    useCurrentUser().value = testUser()
    await vi.waitFor(async () =>
      expect(await savedSignedInUser()).toEqual(testUser()),
    )

    useCurrentUser().value!.shelves.push({
      id: 'cafe',
      name: 'Cafe',
      ownerId: 'user-1',
    })

    await vi.waitFor(async () =>
      expect((await savedSignedInUser())?.shelves).toHaveLength(3),
    )
  })

  it('leaves the device alone when the user is forgotten', async () => {
    useCurrentUser().value = null
    await new Promise(resolve => setTimeout(resolve))

    expect(await savedSignedInUser()).toBeUndefined()
  })
})

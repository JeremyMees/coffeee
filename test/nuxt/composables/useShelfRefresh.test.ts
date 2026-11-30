import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useStock } from '~/queries/coffees'
import type { Member } from '#test/support/types'
import { useShelfRefresh } from '#imports'
import { fakeWorker, forgetWorker, isFetching, runOn } from '../fixtures'
import { scenario, signIn } from '../server'

let sarah: Member
let tom: Member

beforeEach(async () => {
  sarah = await scenario.member('Sarah')
  tom = await scenario.member('Tom')
  await scenario.joinShelf(tom, sarah.shelf)
  await scenario.coffee(sarah.shelf, { name: 'Ayele Fulasa' }, tom)
  await signIn(sarah)
})

afterEach(() => {
  forgetWorker()
})

async function shownStock() {
  const stock = await runOn('/', () => {
    useShelfRefresh()

    return useStock(sarah.shelf.id)
  })
  await vi.waitFor(() => expect(stock.data.value).toHaveLength(1))

  return () => stock.data.value?.map(found => found.name)
}

describe('useShelfRefresh', () => {
  it('refreshes a shelf as soon as a push about it arrives', async () => {
    const worker = fakeWorker()
    const names = await shownStock()

    await scenario.coffee(sarah.shelf, { name: 'Kii' }, tom)
    worker.pushArrives(sarah.shelf.id)

    await vi.waitFor(() =>
      expect(names()).toEqual(expect.arrayContaining(['Ayele Fulasa', 'Kii'])),
    )
  })

  it('leaves the shelf alone for a push about another shelf', async () => {
    const worker = fakeWorker()
    const names = await shownStock()

    await scenario.coffee(sarah.shelf, { name: 'Kii' }, tom)
    worker.pushArrives('another-shelf')
    worker.pushArrives()

    expect(isFetching(queryKeys.stock(sarah.shelf.id))).toBe(false)
    await flushPromises()
    expect(names()).toEqual(['Ayele Fulasa'])
  })
})

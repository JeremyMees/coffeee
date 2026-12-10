import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ScopedListPicker from '~/components/form/ScopedListPicker.vue'
import {
  tid,
  byTestId,
  chipLabels,
  click,
  inputValue,
  pickScoped,
  type,
  addNextField,
  pressEnter,
} from '../../fixtures'
import { scenario, signIn } from '../../server'

beforeEach(async () => {
  const sarah = await scenario.member('Sarah')
  await scenario.coffee(sarah.shelf, {
    origins: ['CO', 'ET', 'BR'],
    farms: [
      { origin: 'CO', name: 'El Paraiso' },
      { origin: 'CO', name: 'Santa Rosa' },
      { origin: 'ET', name: 'Santa Rosa' },
      { origin: 'BR', name: 'Santa Rosa' },
    ],
  })
  await signIn(sarah)
})

function mountPicker(props: Record<string, unknown> = {}) {
  return mountSuspended(ScopedListPicker, {
    props: {
      id: 'coffee-farms',
      endpoint: '/api/farms',
      origins: ['CO'],
      placeholder: 'Search or add a farm',
      hint: "Type the farm's name",
      ...props,
    },
    attrs: { 'data-testid': 'coffee-farms' },
    attachTo: document.body,
  })
}

function optionTexts() {
  return [
    ...document.body.querySelectorAll<HTMLElement>(
      `${tid('scoped-option')}, ${tid('scoped-option-new')}`,
    ),
  ].map(element => element.textContent?.replace(/\s+/g, ' ').trim())
}

describe('ScopedListPicker', () => {
  it('waits for an origin before it can be used', async () => {
    await mountPicker({ origins: [] })

    const input = byTestId<HTMLInputElement>('coffee-farms')!
    expect(input.disabled).toBe(true)
    expect(input.placeholder).toBe('Pick an origin first')
  })

  it('asks the list only for entries of the coffee’s origins', async () => {
    await mountPicker({ origins: ['CO', 'ET'] })

    await type('coffee-farms', 'santa rosa')

    await vi.waitFor(() =>
      expect(optionTexts()).toEqual([
        'Santa Rosa · Colombia',
        'Santa Rosa · Ethiopia',
      ]),
    )
  })

  it('names the country only when there are several origins', async () => {
    await mountPicker()

    await type('coffee-farms', 'santa rosa')

    await vi.waitFor(() => expect(optionTexts()).toEqual(['Santa Rosa']))
  })

  it('offers to add a new entry in each origin', async () => {
    await mountPicker({ origins: ['CO', 'ET'] })

    await type('coffee-farms', 'El Paraiso')

    await vi.waitFor(() =>
      expect(optionTexts()).toEqual([
        'Add “El Paraiso” in Ethiopia',
        'El Paraiso · Colombia',
      ]),
    )
  })

  it('adds a picked entry and clears the search', async () => {
    const picker = await mountPicker()

    await pickScoped('coffee-farms', 'paraiso', 'El Paraiso')

    expect(picker.emitted('update:modelValue')).toEqual([
      [[{ origin: 'CO', name: 'El Paraiso' }]],
    ])
    expect(inputValue('coffee-farms')).toBe('')
  })

  it('adds a new entry by the name typed', async () => {
    const picker = await mountPicker()

    await pickScoped('coffee-farms', ' La Esperanza ', 'Add “La Esperanza”')

    expect(picker.emitted('update:modelValue')).toEqual([
      [[{ origin: 'CO', name: 'La Esperanza' }]],
    ])
  })

  it('leaves out entries already picked', async () => {
    await mountPicker({
      modelValue: [{ origin: 'CO', name: 'santa rosa' }],
    })

    await type('coffee-farms', 'Santa Rosa')

    await vi.waitFor(() =>
      expect(byTestId('scoped-hint')!.textContent?.trim()).toBe(
        "Type the farm's name",
      ),
    )
  })

  it('shows and removes the picks', async () => {
    const picker = await mountPicker({
      origins: ['CO', 'ET'],
      modelValue: [
        { origin: 'CO', name: 'El Paraiso' },
        { origin: 'ET', name: 'Santa Rosa' },
      ],
    })

    expect(chipLabels('coffee-farms-chips')).toEqual([
      'El Paraiso',
      'Santa Rosa',
    ])

    await click('coffee-farms-chips', 'chip-remove')

    expect(picker.emitted('update:modelValue')).toEqual([
      [[{ origin: 'ET', name: 'Santa Rosa' }]],
    ])
  })

  it('is marked invalid when its field has an error', async () => {
    await mountPicker({ invalid: true })

    expect(byTestId('coffee-farms')!.getAttribute('aria-invalid')).toBe('true')
  })

  it('closes its list after a pick', async () => {
    await mountPicker()

    await pickScoped('coffee-farms', 'paraiso', 'El Paraiso')

    await vi.waitFor(() => expect(optionTexts()).toEqual([]))
  })

  it('moves to the next field when return is pressed with nothing typed', async () => {
    await mountPicker()
    const next = addNextField()
    await type('coffee-farms', '')

    await pressEnter('coffee-farms')

    expect(byTestId('coffee-farms')!.getAttribute('enterkeyhint')).toBe('next')
    expect(document.activeElement).toBe(next)
    next.remove()
  })
})

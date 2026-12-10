import { afterEach, describe, expect, it, vi } from 'vitest'
import { focusNextField, pickThenMoveOn } from '#imports'

function build(html: string) {
  document.body.innerHTML = html

  return document.querySelector<HTMLElement>('#from')!
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('focusNextField', () => {
  it('focuses the field after the one given', () => {
    const from = build(
      '<form><input id="from" /><button type="button">Skip</button><textarea id="next"></textarea></form>',
    )

    focusNextField(from)

    expect(document.activeElement?.id).toBe('next')
  })

  it('skips fields that cannot be used or reached', () => {
    const from = build(
      '<form><input id="from" /><input type="hidden" /><input disabled /><input tabindex="-1" /><button id="next" type="button" aria-haspopup="dialog">Pick a date</button></form>',
    )

    focusNextField(from)

    expect(document.activeElement?.id).toBe('next')
  })

  it('stays within the step that is showing', () => {
    const from = build(
      '<form><div data-pane="1"><input id="from" /></div><div data-pane="2"><input id="other" /></div></form>',
    )
    from.focus()

    focusNextField(from)

    expect(document.activeElement).toBe(document.body)
  })

  it('lets go of the last field so the keyboard can close', () => {
    const from = build('<form><input id="from" /></form>')
    from.focus()

    focusNextField(from)

    expect(document.activeElement).toBe(document.body)
  })
})

function enter(from: HTMLElement) {
  const event = new KeyboardEvent('keydown', {
    key: 'Enter',
    bubbles: true,
    cancelable: true,
  })
  Object.defineProperty(event, 'target', { value: from })

  return event
}

function buildList(options: string) {
  const from = build(
    `<form><input id="from" aria-controls="list" /><input id="next" /></form><div id="list">${options}</div>`,
  )
  const picked: string[] = []
  document
    .querySelectorAll<HTMLElement>('[role="option"]')
    .forEach(option =>
      option.addEventListener('click', () => picked.push(option.id)),
    )

  return { from, picked }
}

describe('pickThenMoveOn', () => {
  it('moves on without picking when nothing is typed', () => {
    const { from, picked } = buildList('<div role="option" id="first"></div>')

    const moved = pickThenMoveOn(enter(from), false)

    expect(moved).toBe(true)
    expect(picked).toEqual([])
    expect(document.activeElement?.id).toBe('next')
  })

  it('picks the highlighted option, then moves on', () => {
    const { from, picked } = buildList(
      '<div role="option" id="first"></div><div role="option" id="second" data-highlighted></div>',
    )

    pickThenMoveOn(enter(from), true)

    expect(picked).toEqual(['second'])
    expect(document.activeElement?.id).toBe('next')
  })

  it('picks the top option when none is highlighted', () => {
    const { from, picked } = buildList(
      '<div role="option" id="first"></div><div role="option" id="second"></div>',
    )

    pickThenMoveOn(enter(from), true)

    expect(picked).toEqual(['first'])
  })

  it('stays put when there is nothing to pick', () => {
    const { from } = buildList('')
    from.focus()

    const moved = pickThenMoveOn(enter(from), true)

    expect(moved).toBe(false)
    expect(document.activeElement).toBe(from)
  })

  it('keeps return from sending the form', () => {
    const { from } = buildList('')
    const event = enter(from)
    const stop = vi.spyOn(event, 'stopPropagation')

    pickThenMoveOn(event, false)

    expect(event.defaultPrevented).toBe(true)
    expect(stop).toHaveBeenCalled()
  })
})

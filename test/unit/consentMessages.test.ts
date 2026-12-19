import { describe, it, expect } from 'vitest'
import { consentMessages } from '../../layers/analytics/app/utils/consentMessages'

function leaves(value: object, prefix = ''): [string, unknown][] {
  return Object.entries(value).flatMap(([key, child]) =>
    typeof child === 'object' && child !== null
      ? leaves(child, `${prefix}${key}.`)
      : [[`${prefix}${key}`, child] as [string, unknown]])
}

describe('consentMessages', () => {
  it('it and en define the same keys', () => {
    const keys = (o: object) => leaves(o).map(([k]) => k).sort()

    expect(keys(consentMessages.en)).toEqual(keys(consentMessages.it))
  })

  it('every message is a non-empty string', () => {
    for (const locale of [consentMessages.it, consentMessages.en]) {
      for (const [key, text] of leaves(locale))
        expect(typeof text === 'string' && text.trim().length > 0, key).toBe(true)
    }
  })
})

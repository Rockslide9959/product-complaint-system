import { describe, expect, it } from 'vitest'
import { removeUndefined } from './removeUndefined'

describe('removeUndefined', () => {
  it('drops keys with undefined values', () => {
    expect(removeUndefined({ a: 1, b: undefined })).toEqual({ a: 1 })
  })

  it('drops keys with blank string values', () => {
    expect(removeUndefined({ a: 'value', b: '', c: '   ' })).toEqual({ a: 'value' })
  })

  it('keeps falsy values that are not blank strings or undefined', () => {
    expect(removeUndefined({ a: 0, b: false, c: null })).toEqual({
      a: 0,
      b: false,
      c: null,
    })
  })

  it('leaves an already-clean object unchanged', () => {
    const input = { a: 1, b: 'text' }
    expect(removeUndefined(input)).toEqual(input)
  })
})

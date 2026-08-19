import { describe, expect, it } from 'vitest'
import { sanitizeFileName } from './fileUtils'

describe('sanitizeFileName', () => {
  it('keeps an ordinary filename unchanged', () => {
    expect(sanitizeFileName('photo.jpg')).toBe('photo.jpg')
  })

  it('strips a Unix-style path traversal attempt down to the basename', () => {
    expect(sanitizeFileName('../../etc/passwd.jpg')).toBe('passwd.jpg')
  })

  it('strips a Windows-style path down to the basename', () => {
    expect(sanitizeFileName('C:\\Users\\evil\\..\\..\\file.jpg')).toBe('file.jpg')
  })

  it('strips control characters', () => {
    expect(sanitizeFileName('bad\x00name.jpg')).toBe('badname.jpg')
  })

  it('falls back to a default name when nothing usable is left', () => {
    expect(sanitizeFileName('   ')).toBe('file')
  })

  it('truncates an excessively long filename to 255 characters', () => {
    const longName = `${'a'.repeat(300)}.jpg`
    expect(sanitizeFileName(longName).length).toBeLessThanOrEqual(255)
  })
})

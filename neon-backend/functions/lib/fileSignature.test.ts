import { describe, expect, it } from 'vitest'
import { matchesFileSignature } from './fileSignature'

function bytes(...values: number[]): Uint8Array {
  return new Uint8Array(values)
}

function withAsciiTail(header: number[], text: string): Uint8Array {
  const tail = new TextEncoder().encode(text)
  const result = new Uint8Array(header.length + tail.length)
  result.set(header, 0)
  result.set(tail, header.length)
  return result
}

describe('matchesFileSignature', () => {
  it('accepts a real JPEG signature', () => {
    expect(matchesFileSignature(bytes(0xff, 0xd8, 0xff, 0xe0), 'jpg')).toBe(true)
  })

  it('rejects a PNG signature claimed as JPEG', () => {
    expect(
      matchesFileSignature(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 'jpg'),
    ).toBe(false)
  })

  it('accepts a real PNG signature', () => {
    expect(
      matchesFileSignature(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 'png'),
    ).toBe(true)
  })

  it('accepts a real WebP signature (RIFF....WEBP)', () => {
    const riffWebp = bytes(
      0x52,
      0x49,
      0x46,
      0x46,
      0x00,
      0x00,
      0x00,
      0x00,
      0x57,
      0x45,
      0x42,
      0x50,
    )
    expect(matchesFileSignature(riffWebp, 'webp')).toBe(true)
  })

  it('rejects a RIFF file that is not WebP', () => {
    const riffOnly = bytes(
      0x52,
      0x49,
      0x46,
      0x46,
      0x00,
      0x00,
      0x00,
      0x00,
      0x41,
      0x56,
      0x49,
      0x20,
    )
    expect(matchesFileSignature(riffOnly, 'webp')).toBe(false)
  })

  it('accepts a real PDF signature', () => {
    const pdf = new TextEncoder().encode('%PDF-1.7\n%...')
    expect(matchesFileSignature(pdf, 'pdf')).toBe(true)
  })

  it('rejects plain text claiming to be a PDF', () => {
    const text = new TextEncoder().encode('just some text, not a pdf')
    expect(matchesFileSignature(text, 'pdf')).toBe(false)
  })

  it('accepts a real legacy .doc OLE signature', () => {
    expect(
      matchesFileSignature(bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1), 'doc'),
    ).toBe(true)
  })

  it('accepts a .docx that has the expected Open XML structure', () => {
    const fakeDocx = withAsciiTail(
      [0x50, 0x4b, 0x03, 0x04],
      '[Content_Types].xml...word/document.xml',
    )
    expect(matchesFileSignature(fakeDocx, 'docx')).toBe(true)
  })

  it('rejects a plain ZIP file (correct ZIP magic bytes, no Open XML structure) claiming to be .docx', () => {
    const plainZip = withAsciiTail([0x50, 0x4b, 0x03, 0x04], 'readme.txt')
    expect(matchesFileSignature(plainZip, 'docx')).toBe(false)
  })

  it('rejects a non-ZIP file claiming to be .docx', () => {
    const notAZip = bytes(0x00, 0x01, 0x02, 0x03)
    expect(matchesFileSignature(notAZip, 'docx')).toBe(false)
  })

  it('rejects an empty buffer for every type', () => {
    const empty = new Uint8Array(0)
    expect(matchesFileSignature(empty, 'jpg')).toBe(false)
    expect(matchesFileSignature(empty, 'pdf')).toBe(false)
    expect(matchesFileSignature(empty, 'docx')).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import {
  validateAttachmentCount,
  validateAttachmentFile,
  validateCombinedSize,
} from './validation'
import {
  MAX_ATTACHMENT_COUNT,
  MAX_COMBINED_SIZE_BYTES,
  MAX_FILE_SIZE_BYTES,
} from './constants'

function makeFile(name: string, type: string, bytes: Uint8Array<ArrayBuffer>): File {
  return new File([bytes], name, { type })
}

const JPEG_HEADER = [0xff, 0xd8, 0xff, 0xe0]
const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const WEBP_HEADER = [
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]
const PDF_HEADER = Array.from(new TextEncoder().encode('%PDF-1.7'))
const DOC_HEADER = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
const DOCX_BYTES = new TextEncoder().encode(
  'PK\x03\x04...[Content_Types].xml...word/document.xml',
)

function paddedFile(
  name: string,
  type: string,
  header: number[],
  totalSize: number,
): File {
  const bytes = new Uint8Array(totalSize)
  bytes.set(header, 0)
  return makeFile(name, type, bytes)
}

describe('validateAttachmentFile', () => {
  it('accepts a valid JPEG', async () => {
    const result = await validateAttachmentFile(
      makeFile('photo.jpg', 'image/jpeg', new Uint8Array(JPEG_HEADER)),
    )
    expect(result.valid).toBe(true)
    expect(result.extension).toBe('jpg')
  })

  it('accepts a valid PNG', async () => {
    const result = await validateAttachmentFile(
      makeFile('photo.png', 'image/png', new Uint8Array(PNG_HEADER)),
    )
    expect(result.valid).toBe(true)
  })

  it('accepts a valid WebP', async () => {
    const result = await validateAttachmentFile(
      makeFile('photo.webp', 'image/webp', new Uint8Array(WEBP_HEADER)),
    )
    expect(result.valid).toBe(true)
  })

  it('accepts a valid PDF', async () => {
    const result = await validateAttachmentFile(
      makeFile('report.pdf', 'application/pdf', new Uint8Array(PDF_HEADER)),
    )
    expect(result.valid).toBe(true)
  })

  it('accepts a valid legacy .doc file', async () => {
    const result = await validateAttachmentFile(
      makeFile('letter.doc', 'application/msword', new Uint8Array(DOC_HEADER)),
    )
    expect(result.valid).toBe(true)
  })

  it('accepts a valid .docx file', async () => {
    const result = await validateAttachmentFile(
      makeFile(
        'letter.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        DOCX_BYTES,
      ),
    )
    expect(result.valid).toBe(true)
  })

  it('rejects an empty file', async () => {
    const result = await validateAttachmentFile(
      makeFile('empty.jpg', 'image/jpeg', new Uint8Array(0)),
    )
    expect(result.valid).toBe(false)
    expect(result.error).toBe('The selected file is empty.')
  })

  it('accepts a file at exactly the 10 MB boundary', async () => {
    const file = paddedFile('big.jpg', 'image/jpeg', JPEG_HEADER, MAX_FILE_SIZE_BYTES)
    const result = await validateAttachmentFile(file)
    expect(result.valid).toBe(true)
  })

  it('rejects a file one byte over the 10 MB limit', async () => {
    const file = paddedFile(
      'toobig.jpg',
      'image/jpeg',
      JPEG_HEADER,
      MAX_FILE_SIZE_BYTES + 1,
    )
    const result = await validateAttachmentFile(file)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/10\.0 MB file limit/)
  })

  it('rejects an unsupported file extension', async () => {
    const result = await validateAttachmentFile(
      makeFile('installer.exe', 'application/x-msdownload', new Uint8Array([0x4d, 0x5a])),
    )
    expect(result.valid).toBe(false)
    expect(result.error).toBe('This file type is not supported.')
  })

  it('rejects a file whose extension and declared MIME type disagree', async () => {
    // Named .jpg but the browser reports it as a PDF — a mismatched
    // extension/MIME pair, caught before signature bytes are even read.
    const result = await validateAttachmentFile(
      makeFile('photo.jpg', 'application/pdf', new Uint8Array(PDF_HEADER)),
    )
    expect(result.valid).toBe(false)
    expect(result.error).toBe('This file type is not supported.')
  })

  it('rejects a file whose real content does not match its extension (disguised file)', async () => {
    // Extension and declared MIME both say JPEG, but the actual bytes are
    // plain text — only the magic-byte check catches this.
    const disguised = makeFile(
      'photo.jpg',
      'image/jpeg',
      new TextEncoder().encode('not actually a jpeg'),
    )
    const result = await validateAttachmentFile(disguised)
    expect(result.valid).toBe(false)
    expect(result.error).toBe('The file contents do not match the selected file type.')
  })
})

describe('validateCombinedSize', () => {
  it('accepts a combined total at exactly the 50 MB boundary', () => {
    expect(validateCombinedSize(MAX_COMBINED_SIZE_BYTES).valid).toBe(true)
  })

  it('rejects a combined total one byte over 50 MB', () => {
    const result = validateCombinedSize(MAX_COMBINED_SIZE_BYTES + 1)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/50\.0 MB/)
  })
})

describe('validateAttachmentCount', () => {
  it('accepts exactly the maximum attachment count', () => {
    expect(validateAttachmentCount(MAX_ATTACHMENT_COUNT).valid).toBe(true)
  })

  it('rejects one more than the maximum attachment count', () => {
    expect(validateAttachmentCount(MAX_ATTACHMENT_COUNT + 1).valid).toBe(false)
  })
})

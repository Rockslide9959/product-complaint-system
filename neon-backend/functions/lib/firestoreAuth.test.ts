import { afterEach, describe, expect, it, vi } from 'vitest'
import { getComplaintAttachmentKeys, isActiveStaff } from './firestoreAuth'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function firestoreDoc(fields: Record<string, unknown>) {
  const encodeValue = (value: unknown): unknown => {
    if (typeof value === 'string') return { stringValue: value }
    if (typeof value === 'boolean') return { booleanValue: value }
    if (typeof value === 'number') return { integerValue: String(value) }
    if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } }
    if (value && typeof value === 'object') {
      return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } }
    }
    return { nullValue: null }
  }
  const encodeFields = (obj: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, encodeValue(v)]))

  return { fields: encodeFields(fields) }
}

describe('isActiveStaff', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('returns true when the caller can read their own active staffUsers doc', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(200, firestoreDoc({ active: true, role: 'staff' })),
        ),
    )
    await expect(isActiveStaff('proj', 'uid-1', 'token')).resolves.toBe(true)
  })

  it('returns false when the staffUsers doc says active:false', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(200, firestoreDoc({ active: false, role: 'staff' })),
        ),
    )
    await expect(isActiveStaff('proj', 'uid-1', 'token')).resolves.toBe(false)
  })

  it('returns false when there is no staffUsers doc for this uid (404)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(404, { error: 'not found' })),
    )
    await expect(isActiveStaff('proj', 'random-uid', 'token')).resolves.toBe(false)
  })

  it('returns false when Firestore rules deny the read (403 — e.g. an anonymous customer token)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(403, { error: 'PERMISSION_DENIED' })),
    )
    await expect(isActiveStaff('proj', 'customer-uid', 'token')).resolves.toBe(false)
  })
})

describe('getComplaintAttachmentKeys', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('returns the storage keys for an existing, readable complaint', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          200,
          firestoreDoc({
            attachments: [
              { storageObjectKey: 'complaints/c1/aaaa.jpg' },
              { storageObjectKey: 'complaints/c1/bbbb.pdf' },
            ],
          }),
        ),
      ),
    )
    await expect(getComplaintAttachmentKeys('proj', 'c1', 'token')).resolves.toEqual([
      'complaints/c1/aaaa.jpg',
      'complaints/c1/bbbb.pdf',
    ])
  })

  it('returns an empty array for a complaint with no attachments', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, firestoreDoc({}))))
    await expect(getComplaintAttachmentKeys('proj', 'c1', 'token')).resolves.toEqual([])
  })

  it('returns null when the complaint does not exist (404)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(404, { error: 'not found' })),
    )
    await expect(
      getComplaintAttachmentKeys('proj', 'missing', 'token'),
    ).resolves.toBeNull()
  })

  it('returns null when the caller is not authorized to read the complaint (403 — non-staff)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(403, { error: 'PERMISSION_DENIED' })),
    )
    await expect(getComplaintAttachmentKeys('proj', 'c1', 'token')).resolves.toBeNull()
  })
})

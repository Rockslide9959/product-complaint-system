import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./lib/auth', () => {
  class UnauthorizedError extends Error {
    constructor(message = 'Unauthorized') {
      super(message)
      this.name = 'UnauthorizedError'
    }
  }
  return { UnauthorizedError, verifyFirebaseIdToken: vi.fn() }
})

vi.mock('./lib/s3', () => ({
  BUCKET_NAME: 'complaint-evidence',
  presignUpload: vi.fn(),
  presignDownload: vi.fn(),
  readObjectHead: vi.fn(),
  deleteObject: vi.fn(),
}))

vi.mock('./lib/firestoreAuth', () => ({
  isActiveStaff: vi.fn(),
  getComplaintAttachmentKeys: vi.fn(),
}))

import app from './attachments'
import { UnauthorizedError, verifyFirebaseIdToken } from './lib/auth'
import { deleteObject, presignDownload, presignUpload, readObjectHead } from './lib/s3'
import { getComplaintAttachmentKeys, isActiveStaff } from './lib/firestoreAuth'

const verifyMock = vi.mocked(verifyFirebaseIdToken)
const presignUploadMock = vi.mocked(presignUpload)
const presignDownloadMock = vi.mocked(presignDownload)
const readObjectHeadMock = vi.mocked(readObjectHead)
const deleteObjectMock = vi.mocked(deleteObject)
const isActiveStaffMock = vi.mocked(isActiveStaff)
const getAttachmentKeysMock = vi.mocked(getComplaintAttachmentKeys)

async function jsonBody(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>
}

function postJson(path: string, body: unknown, token = 'valid-token') {
  return app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  process.env['FIREBASE_PROJECT_ID'] = 'demo-project'
  vi.clearAllMocks()
  verifyMock.mockResolvedValue({ uid: 'customer-1', isAnonymous: true })
})

describe('POST /uploads/presign', () => {
  it('rejects a request with no valid Firebase session', async () => {
    verifyMock.mockRejectedValue(new UnauthorizedError())
    const res = await postJson('/uploads/presign', {
      complaintId: 'c1',
      contentType: 'image/jpeg',
      sizeBytes: 1000,
    })
    expect(res.status).toBe(401)
  })

  it('rejects a complaintId that could escape the storage path (path traversal attempt)', async () => {
    const res = await postJson('/uploads/presign', {
      complaintId: '../other-complaint',
      contentType: 'image/jpeg',
      sizeBytes: 1000,
    })
    expect(res.status).toBe(400)
    expect(presignUploadMock).not.toHaveBeenCalled()
  })

  it('rejects an unsupported content type', async () => {
    const res = await postJson('/uploads/presign', {
      complaintId: 'c1',
      contentType: 'application/x-msdownload',
      sizeBytes: 1000,
    })
    expect(res.status).toBe(400)
    expect((await jsonBody(res)).error).toBe('unsupported_type')
  })

  it('rejects an empty file (0 bytes)', async () => {
    const res = await postJson('/uploads/presign', {
      complaintId: 'c1',
      contentType: 'image/jpeg',
      sizeBytes: 0,
    })
    expect(res.status).toBe(400)
    expect((await jsonBody(res)).error).toBe('empty_file')
  })

  it('rejects a file over the 10 MB limit', async () => {
    const res = await postJson('/uploads/presign', {
      complaintId: 'c1',
      contentType: 'image/jpeg',
      sizeBytes: 10 * 1024 * 1024 + 1,
    })
    expect(res.status).toBe(400)
    expect((await jsonBody(res)).error).toBe('file_too_large')
  })

  it('accepts a file at exactly the 10 MB boundary and mints a key under the right complaint', async () => {
    presignUploadMock.mockResolvedValue({
      url: 'https://signed.example/put',
      expiresInSeconds: 300,
    })
    const res = await postJson('/uploads/presign', {
      complaintId: 'c1',
      contentType: 'image/jpeg',
      sizeBytes: 10 * 1024 * 1024,
    })
    expect(res.status).toBe(200)
    const body = await jsonBody(res)
    expect(body.storageObjectKey).toMatch(/^complaints\/c1\/[0-9a-f-]{36}\.jpg$/)
    expect(presignUploadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: 'image/jpeg',
        contentLength: 10 * 1024 * 1024,
      }),
    )
  })
})

describe('POST /uploads/confirm', () => {
  it('rejects a malformed storage key', async () => {
    const res = await postJson('/uploads/confirm', { key: '../../etc/passwd' })
    expect(res.status).toBe(400)
  })

  it('returns not_found when the object never arrived in storage', async () => {
    readObjectHeadMock.mockResolvedValue(null)
    const res = await postJson('/uploads/confirm', {
      key: 'complaints/c1/11111111-1111-1111-1111-111111111111.jpg',
    })
    expect(res.status).toBe(404)
  })

  it('deletes and rejects an object whose real bytes do not match its declared type', async () => {
    // Header bytes for a PNG, uploaded under a .jpg key — the classic
    // "disguised file" attack this endpoint exists to catch.
    readObjectHeadMock.mockResolvedValue(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
    const key = 'complaints/c1/11111111-1111-1111-1111-111111111111.jpg'
    const res = await postJson('/uploads/confirm', { key })
    expect(res.status).toBe(422)
    expect((await jsonBody(res)).error).toBe('signature_mismatch')
    expect(deleteObjectMock).toHaveBeenCalledWith(key)
  })

  it('accepts an object whose real bytes match its declared type', async () => {
    readObjectHeadMock.mockResolvedValue(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))
    const res = await postJson('/uploads/confirm', {
      key: 'complaints/c1/11111111-1111-1111-1111-111111111111.jpg',
    })
    expect(res.status).toBe(200)
    expect(deleteObjectMock).not.toHaveBeenCalled()
  })
})

describe('POST /uploads/cleanup', () => {
  it('only deletes well-formed keys and ignores garbage entries, always returning 204', async () => {
    const res = await postJson('/uploads/cleanup', {
      keys: [
        'complaints/c1/11111111-1111-1111-1111-111111111111.jpg',
        '../../etc/passwd',
        'not-even-a-path',
      ],
    })
    expect(res.status).toBe(204)
    expect(deleteObjectMock).toHaveBeenCalledTimes(1)
    expect(deleteObjectMock).toHaveBeenCalledWith(
      'complaints/c1/11111111-1111-1111-1111-111111111111.jpg',
    )
  })
})

describe('GET /downloads/presign', () => {
  function get(query: string, token = 'staff-token') {
    return app.request(`/downloads/presign?${query}`, {
      headers: { authorization: `Bearer ${token}` },
    })
  }

  it('rejects a caller who is not active staff', async () => {
    isActiveStaffMock.mockResolvedValue(false)
    getAttachmentKeysMock.mockResolvedValue(['complaints/c1/aaaa.jpg'])
    const res = await get('complaintId=c1&key=complaints/c1/aaaa.jpg')
    expect(res.status).toBe(403)
    expect(presignDownloadMock).not.toHaveBeenCalled()
  })

  it('returns not_found for a complaint the caller cannot read (e.g. it does not exist)', async () => {
    isActiveStaffMock.mockResolvedValue(true)
    getAttachmentKeysMock.mockResolvedValue(null)
    const res = await get('complaintId=missing&key=complaints/missing/aaaa.jpg')
    expect(res.status).toBe(404)
  })

  it('returns not_found when the key does not belong to the requested complaint (cross-complaint access attempt)', async () => {
    isActiveStaffMock.mockResolvedValue(true)
    getAttachmentKeysMock.mockResolvedValue(['complaints/c1/aaaa.jpg'])
    const res = await get('complaintId=c1&key=complaints/OTHER-COMPLAINT/bbbb.jpg')
    expect(res.status).toBe(404)
    expect(presignDownloadMock).not.toHaveBeenCalled()
  })

  it('returns a presigned URL for an authorized staff member requesting a real attachment on the right complaint', async () => {
    isActiveStaffMock.mockResolvedValue(true)
    getAttachmentKeysMock.mockResolvedValue(['complaints/c1/aaaa.jpg'])
    presignDownloadMock.mockResolvedValue({
      url: 'https://signed.example/get',
      expiresInSeconds: 60,
    })
    const res = await get('complaintId=c1&key=complaints/c1/aaaa.jpg')
    expect(res.status).toBe(200)
    expect((await jsonBody(res)).downloadUrl).toBe('https://signed.example/get')
  })
})

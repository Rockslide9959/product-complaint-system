import { describe, expect, it, vi } from 'vitest'
import { uploadAttachments } from './uploadAttachments'
import type { IAttachmentStorageService } from './neonStorageService'

function jpegFile(name: string): File {
  return new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], name, {
    type: 'image/jpeg',
  })
}

function makeFakeStorageService(overrides: Partial<IAttachmentStorageService> = {}) {
  const presignUpload = vi.fn(async ({ contentType }: { contentType: string }) => ({
    uploadUrl: 'https://signed.example/put',
    storageObjectKey: `complaints/c1/${crypto.randomUUID()}.${contentType.split('/')[1]}`,
  }))
  const uploadFile = vi.fn(
    async (_params: Parameters<IAttachmentStorageService['uploadFile']>[0]) => undefined,
  )
  const confirmUpload = vi.fn(
    async (_params: Parameters<IAttachmentStorageService['confirmUpload']>[0]) =>
      undefined,
  )
  const cleanup = vi.fn(
    async (_params: Parameters<IAttachmentStorageService['cleanup']>[0]) => undefined,
  )
  const presignDownload = vi.fn(
    async (_params: Parameters<IAttachmentStorageService['presignDownload']>[0]) => ({
      downloadUrl: 'https://signed.example/get',
    }),
  )

  const service: IAttachmentStorageService = {
    presignUpload,
    uploadFile,
    confirmUpload,
    cleanup,
    presignDownload,
    ...overrides,
  }
  return { service, presignUpload, uploadFile, confirmUpload, cleanup, presignDownload }
}

describe('uploadAttachments', () => {
  it('returns an empty array when no files are given (complaint without attachments)', async () => {
    const { service } = makeFakeStorageService()
    const result = await uploadAttachments({
      files: [],
      complaintId: 'c1',
      uploaderUid: 'uid-1',
      idToken: 'token',
      storageService: service,
    })
    expect(result).toEqual([])
  })

  it('uploads and confirms multiple valid files, returning metadata for each', async () => {
    const { service } = makeFakeStorageService()
    const result = await uploadAttachments({
      files: [jpegFile('a.jpg'), jpegFile('b.jpg')],
      complaintId: 'c1',
      uploaderUid: 'uid-1',
      idToken: 'token',
      storageService: service,
    })
    expect(result).toHaveLength(2)
    expect(result[0]?.uploadedByUserId).toBe('uid-1')
    expect(result[0]?.contentType).toBe('image/jpeg')
  })

  it('reports per-file upload progress', async () => {
    const { service } = makeFakeStorageService({
      uploadFile: vi.fn(async ({ onProgress }) => {
        onProgress?.(0.5)
        onProgress?.(1)
      }),
    })
    const progressEvents: Array<[number, number]> = []
    await uploadAttachments({
      files: [jpegFile('a.jpg')],
      complaintId: 'c1',
      uploaderUid: 'uid-1',
      idToken: 'token',
      storageService: service,
      onFileProgress: (index, fraction) => progressEvents.push([index, fraction]),
    })
    expect(progressEvents).toEqual([
      [0, 0.5],
      [0, 1],
    ])
  })

  it('cleans up every already-uploaded object when a later file fails to upload', async () => {
    const uploadFile = vi
      .fn()
      .mockResolvedValueOnce(undefined) // file 1 uploads fine
      .mockRejectedValueOnce(new Error('network error')) // file 2 fails
    const { service, cleanup, confirmUpload } = makeFakeStorageService({ uploadFile })

    await expect(
      uploadAttachments({
        files: [jpegFile('a.jpg'), jpegFile('b.jpg')],
        complaintId: 'c1',
        uploaderUid: 'uid-1',
        idToken: 'token',
        storageService: service,
      }),
    ).rejects.toThrow('network error')

    // Only file 1 made it through confirm, so only its key should be cleaned up.
    expect(confirmUpload).toHaveBeenCalledTimes(1)
    expect(cleanup).toHaveBeenCalledTimes(1)
    const cleanupCall = cleanup.mock.calls[0]?.[0] as { storageObjectKeys: string[] }
    expect(cleanupCall.storageObjectKeys).toHaveLength(1)
  })

  it('cleans up an uploaded object when server-side confirmation rejects it', async () => {
    const { service, cleanup } = makeFakeStorageService({
      confirmUpload: vi.fn().mockRejectedValue(new Error('signature mismatch')),
    })

    await expect(
      uploadAttachments({
        files: [jpegFile('a.jpg')],
        complaintId: 'c1',
        uploaderUid: 'uid-1',
        idToken: 'token',
        storageService: service,
      }),
    ).rejects.toThrow('signature mismatch')

    expect(cleanup).toHaveBeenCalledWith(
      expect.objectContaining({
        storageObjectKeys: expect.arrayContaining([expect.any(String)]),
      }),
    )
  })

  it('never calls presignUpload for a file that fails validation, and cleans up with an empty key list', async () => {
    const { service, cleanup, presignUpload } = makeFakeStorageService()
    const invalidFile = new File([new Uint8Array(0)], 'empty.jpg', { type: 'image/jpeg' })

    await expect(
      uploadAttachments({
        files: [invalidFile],
        complaintId: 'c1',
        uploaderUid: 'uid-1',
        idToken: 'token',
        storageService: service,
      }),
    ).rejects.toThrow('empty')

    expect(presignUpload).not.toHaveBeenCalled()
    expect(cleanup).toHaveBeenCalledWith(
      expect.objectContaining({ storageObjectKeys: [] }),
    )
  })
})

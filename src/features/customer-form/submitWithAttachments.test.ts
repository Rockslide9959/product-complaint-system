import { describe, expect, it, vi } from 'vitest'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import type { IAttachmentStorageService } from '@/lib/attachments/neonStorageService'
import { submitComplaintWithAttachments } from './submitWithAttachments'
import type { AttachmentDraft } from './steps/attachmentDraft'

function fakeSubmission(): ComplaintSubmission {
  return {
    customer: {
      name: 'Jane Customer',
      email: 'jane@example.com',
      phone: '555-0100',
      preferredContactMethod: 'email',
      companyName: '',
      location: '',
    },
    product: {
      productName: 'Widget',
      skuOrModelNumber: 'W-1',
      batchLotSerialNumber: '',
      dateOfPurchase: '2026-01-01',
      invoiceNumber: '',
      storeOrLocation: '',
    },
    complaint: {
      summary: 'A sufficiently long complaint summary for testing purposes.',
      category: 'product_defect',
      dateIssueDiscovered: '2026-01-02',
      quantityAffected: '',
      productStillUsable: true,
      injuryOccurred: false,
      injuryExplanation: '',
      evidenceLinks: [],
    },
    consentConfirmed: true,
  }
}

function draftFor(name: string): AttachmentDraft {
  return {
    id: name,
    file: new File([new Uint8Array([0xff, 0xd8, 0xff])], name, { type: 'image/jpeg' }),
    status: 'pending',
    progress: 0,
    previewUrl: null,
  }
}

const noopStorageService: IAttachmentStorageService = {
  presignUpload: vi.fn(),
  uploadFile: vi.fn(),
  confirmUpload: vi.fn(),
  cleanup: vi.fn(),
  presignDownload: vi.fn(),
}

describe('submitComplaintWithAttachments', () => {
  it('submits successfully with no attachments (complaint without attachments)', async () => {
    const submitComplaint = vi.fn().mockResolvedValue({
      referenceNumber: 'PCR-2026-TEST',
      complaintId: 'c1',
    })
    const uploadAttachments = vi.fn()

    const outcome = await submitComplaintWithAttachments({
      data: fakeSubmission(),
      attachments: [],
      customerUid: 'uid-1',
      getIdToken: vi.fn().mockResolvedValue('token'),
      reserveComplaintId: () => 'c1',
      submitComplaint,
      uploadAttachments,
      storageService: noopStorageService,
    })

    expect(outcome).toEqual({
      ok: true,
      result: { referenceNumber: 'PCR-2026-TEST', complaintId: 'c1' },
    })
    expect(uploadAttachments).not.toHaveBeenCalled()
    expect(submitComplaint).toHaveBeenCalledWith(fakeSubmission(), 'uid-1', 'c1', [])
  })

  it('returns an "upload" failure and never writes the complaint when a file upload fails', async () => {
    const uploadAttachments = vi
      .fn()
      .mockRejectedValue(new Error('photo.jpg exceeds the 10 MB file limit.'))
    const submitComplaint = vi.fn()

    const outcome = await submitComplaintWithAttachments({
      data: fakeSubmission(),
      attachments: [draftFor('photo.jpg')],
      customerUid: 'uid-1',
      getIdToken: vi.fn().mockResolvedValue('token'),
      reserveComplaintId: () => 'c1',
      submitComplaint,
      uploadAttachments,
      storageService: noopStorageService,
    })

    expect(outcome).toEqual({
      ok: false,
      stage: 'upload',
      message: 'photo.jpg exceeds the 10 MB file limit.',
    })
    expect(submitComplaint).not.toHaveBeenCalled()
  })

  it('cleans up successfully-uploaded objects when the Firestore write fails afterwards (database failure after storage upload)', async () => {
    const uploadedAttachment = {
      originalFileName: 'photo.jpg',
      storageObjectKey: 'complaints/c1/11111111-1111-1111-1111-111111111111.jpg',
      contentType: 'image/jpeg',
      fileSizeBytes: 1000,
      uploadedAtUtc: {} as never,
      uploadedByUserId: 'uid-1',
    }
    const uploadAttachments = vi.fn().mockResolvedValue([uploadedAttachment])
    const submitComplaint = vi
      .fn()
      .mockRejectedValue(new Error('Firestore is unavailable'))
    const cleanup = vi.fn().mockResolvedValue(undefined)

    const outcome = await submitComplaintWithAttachments({
      data: fakeSubmission(),
      attachments: [draftFor('photo.jpg')],
      customerUid: 'uid-1',
      getIdToken: vi.fn().mockResolvedValue('staff-token'),
      reserveComplaintId: () => 'c1',
      submitComplaint,
      uploadAttachments,
      storageService: { ...noopStorageService, cleanup },
    })

    expect(outcome.ok).toBe(false)
    if (!outcome.ok) {
      expect(outcome.stage).toBe('save')
      expect(outcome.message).toMatch(/Something went wrong/)
    }
    expect(cleanup).toHaveBeenCalledWith({
      idToken: 'staff-token',
      storageObjectKeys: ['complaints/c1/11111111-1111-1111-1111-111111111111.jpg'],
    })
  })

  it('still returns a save-stage failure even if the cleanup call itself fails (cleanup is best-effort)', async () => {
    const uploadAttachments = vi.fn().mockResolvedValue([
      {
        originalFileName: 'photo.jpg',
        storageObjectKey: 'complaints/c1/11111111-1111-1111-1111-111111111111.jpg',
        contentType: 'image/jpeg',
        fileSizeBytes: 1000,
        uploadedAtUtc: {} as never,
        uploadedByUserId: 'uid-1',
      },
    ])
    const submitComplaint = vi
      .fn()
      .mockRejectedValue(new Error('Firestore is unavailable'))
    const cleanup = vi.fn().mockRejectedValue(new Error('cleanup also failed'))

    const outcome = await submitComplaintWithAttachments({
      data: fakeSubmission(),
      attachments: [draftFor('photo.jpg')],
      customerUid: 'uid-1',
      getIdToken: vi.fn().mockResolvedValue('token'),
      reserveComplaintId: () => 'c1',
      submitComplaint,
      uploadAttachments,
      storageService: { ...noopStorageService, cleanup },
    })

    expect(outcome.ok).toBe(false)
  })

  it("reserves a fresh complaint id on every call so a retry never reuses a previous attempt's id", async () => {
    const reserveComplaintId = vi.fn().mockReturnValueOnce('c1').mockReturnValueOnce('c2')
    const submitComplaint = vi
      .fn()
      .mockResolvedValue({ referenceNumber: 'R', complaintId: 'c2' })

    await submitComplaintWithAttachments({
      data: fakeSubmission(),
      attachments: [],
      customerUid: 'uid-1',
      getIdToken: vi.fn(),
      reserveComplaintId,
      submitComplaint,
      uploadAttachments: vi.fn(),
      storageService: noopStorageService,
    })
    await submitComplaintWithAttachments({
      data: fakeSubmission(),
      attachments: [],
      customerUid: 'uid-1',
      getIdToken: vi.fn(),
      reserveComplaintId,
      submitComplaint,
      uploadAttachments: vi.fn(),
      storageService: noopStorageService,
    })

    expect(submitComplaint).toHaveBeenNthCalledWith(
      1,
      fakeSubmission(),
      'uid-1',
      'c1',
      [],
    )
    expect(submitComplaint).toHaveBeenNthCalledWith(
      2,
      fakeSubmission(),
      'uid-1',
      'c2',
      [],
    )
  })
})

import { getNeonFunctionsUrl } from './config'

/**
 * Thin client for the Neon Function that fronts Neon Object Storage (see
 * neon-backend/functions/attachments.ts). Kept as its own small interface —
 * IAttachmentStorageService — so the rest of the app (uploadAttachments.ts,
 * the upload UI) depends only on this shape, not on Neon specifically.
 * Neon Object Storage is still in beta; if it's ever swapped for another
 * S3-compatible provider, only this file and the Neon Function need to
 * change.
 */
export interface PresignedUpload {
  uploadUrl: string
  storageObjectKey: string
}

export interface PresignedDownload {
  downloadUrl: string
}

export interface IAttachmentStorageService {
  presignUpload(params: {
    idToken: string
    complaintId: string
    contentType: string
    sizeBytes: number
  }): Promise<PresignedUpload>

  uploadFile(params: {
    uploadUrl: string
    file: File
    contentType: string
    onProgress?: (fractionComplete: number) => void
    signal?: AbortSignal
  }): Promise<void>

  confirmUpload(params: { idToken: string; storageObjectKey: string }): Promise<void>

  /** Best-effort cleanup; failures are swallowed since this only runs during error handling. */
  cleanup(params: { idToken: string; storageObjectKeys: string[] }): Promise<void>

  presignDownload(params: {
    idToken: string
    complaintId: string
    storageObjectKey: string
  }): Promise<PresignedDownload>
}

export class AttachmentUploadError extends Error {}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string }
    return body.message ?? fallback
  } catch {
    return fallback
  }
}

export class NeonAttachmentStorageService implements IAttachmentStorageService {
  async presignUpload({
    idToken,
    complaintId,
    contentType,
    sizeBytes,
  }: {
    idToken: string
    complaintId: string
    contentType: string
    sizeBytes: number
  }): Promise<PresignedUpload> {
    const response = await fetch(`${getNeonFunctionsUrl()}/uploads/presign`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ complaintId, contentType, sizeBytes }),
    })
    if (!response.ok) {
      throw new AttachmentUploadError(
        await readErrorMessage(response, 'Could not prepare the file for upload.'),
      )
    }
    return (await response.json()) as PresignedUpload
  }

  uploadFile({
    uploadUrl,
    file,
    contentType,
    onProgress,
    signal,
  }: {
    uploadUrl: string
    file: File
    contentType: string
    onProgress?: (fractionComplete: number) => void
    signal?: AbortSignal
  }): Promise<void> {
    // XMLHttpRequest, not fetch, because it's the reliable cross-browser
    // way to get upload progress events for a large PUT body.
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('PUT', uploadUrl, true)
      xhr.setRequestHeader('Content-Type', contentType)

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total)
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve()
        else
          reject(
            new AttachmentUploadError(
              'The file could not be uploaded. Please try again.',
            ),
          )
      }
      xhr.onerror = () =>
        reject(
          new AttachmentUploadError('The file could not be uploaded. Please try again.'),
        )
      xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'))

      signal?.addEventListener('abort', () => xhr.abort())

      xhr.send(file)
    })
  }

  async confirmUpload({
    idToken,
    storageObjectKey,
  }: {
    idToken: string
    storageObjectKey: string
  }): Promise<void> {
    const response = await fetch(`${getNeonFunctionsUrl()}/uploads/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ key: storageObjectKey }),
    })
    if (!response.ok) {
      throw new AttachmentUploadError(
        await readErrorMessage(
          response,
          'The file contents do not match the selected file type.',
        ),
      )
    }
  }

  async cleanup({
    idToken,
    storageObjectKeys,
  }: {
    idToken: string
    storageObjectKeys: string[]
  }): Promise<void> {
    if (storageObjectKeys.length === 0) return
    try {
      await fetch(`${getNeonFunctionsUrl()}/uploads/cleanup`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ keys: storageObjectKeys }),
      })
    } catch {
      // Best-effort only — this runs during error handling for an upload
      // that already failed; a cleanup failure must not mask that error or
      // block the user from retrying.
    }
  }

  async presignDownload({
    idToken,
    complaintId,
    storageObjectKey,
  }: {
    idToken: string
    complaintId: string
    storageObjectKey: string
  }): Promise<PresignedDownload> {
    const params = new URLSearchParams({ complaintId, key: storageObjectKey })
    const response = await fetch(`${getNeonFunctionsUrl()}/downloads/presign?${params}`, {
      headers: { authorization: `Bearer ${idToken}` },
    })
    if (response.status === 403) {
      throw new AttachmentUploadError('You are not authorized to view this attachment.')
    }
    if (response.status === 404) {
      throw new AttachmentUploadError(
        'This attachment could not be found. It may have been removed.',
      )
    }
    if (!response.ok) {
      throw new AttachmentUploadError('Could not open this attachment. Please try again.')
    }
    return (await response.json()) as PresignedDownload
  }
}

export const attachmentStorageService: IAttachmentStorageService =
  new NeonAttachmentStorageService()

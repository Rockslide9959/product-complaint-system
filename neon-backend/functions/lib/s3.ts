import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

/**
 * Neon Object Storage speaks the real S3 wire protocol, so the standard AWS
 * SDK for JavaScript works unmodified — no proprietary client. Credentials
 * and endpoint (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3,
 * AWS_REGION) are injected automatically into this function's environment
 * by `neon deploy`, the same way DATABASE_URL would be for a function that
 * used Postgres. Nothing here reads or logs those values directly.
 */

export const BUCKET_NAME = 'complaint-evidence'

let client: S3Client | null = null

function getClient(): S3Client {
  if (client) return client
  const endpoint = process.env['AWS_ENDPOINT_URL_S3']
  const region = process.env['AWS_REGION']
  if (!endpoint || !region) {
    throw new Error(
      'Neon Object Storage credentials are not configured (AWS_ENDPOINT_URL_S3 / AWS_REGION missing). ' +
        'This function must be deployed with `neon deploy` from neon-backend/ so Neon can inject them — see README.md.',
    )
  }
  client = new S3Client({ region, endpoint, forcePathStyle: true })
  return client
}

const UPLOAD_URL_EXPIRY_SECONDS = 5 * 60
const DOWNLOAD_URL_EXPIRY_SECONDS = 60

export async function presignUpload(params: {
  key: string
  contentType: string
  contentLength: number
}): Promise<{ url: string; expiresInSeconds: number }> {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: params.key,
    ContentType: params.contentType,
    ContentLength: params.contentLength,
  })
  // Binding ContentType/ContentLength into the signature means the browser
  // MUST send exactly those headers on its PUT — a client can't bait-and-
  // switch a larger file or a different type past this presigned URL.
  const url = await getSignedUrl(getClient(), command, {
    expiresIn: UPLOAD_URL_EXPIRY_SECONDS,
  })
  return { url, expiresInSeconds: UPLOAD_URL_EXPIRY_SECONDS }
}

export async function presignDownload(key: string): Promise<{
  url: string
  expiresInSeconds: number
}> {
  const command = new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key })
  const url = await getSignedUrl(getClient(), command, {
    expiresIn: DOWNLOAD_URL_EXPIRY_SECONDS,
  })
  return { url, expiresInSeconds: DOWNLOAD_URL_EXPIRY_SECONDS }
}

/**
 * Reads only the first `byteLength` bytes of an object — used to verify a
 * just-uploaded file's real magic-byte signature without ever buffering
 * the whole (up to 10MB) object in this function's memory.
 */
export async function readObjectHead(
  key: string,
  byteLength: number,
): Promise<Uint8Array | null> {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Range: `bytes=0-${byteLength - 1}`,
    })
    const response = await getClient().send(command)
    if (!response.Body) return null
    const bytes = await response.Body.transformToByteArray()
    return bytes
  } catch (error) {
    if (isNotFoundError(error)) return null
    throw error
  }
}

export async function deleteObject(key: string): Promise<void> {
  try {
    await getClient().send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: key }))
  } catch (error) {
    if (isNotFoundError(error)) return
    throw error
  }
}

function isNotFoundError(error: unknown): boolean {
  const name = error instanceof Error ? error.name : ''
  return name === 'NoSuchKey' || name === 'NotFound'
}

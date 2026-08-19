import { Hono } from 'hono'
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  extensionForMimeType,
  isAllowedExtension,
} from './lib/constants'
import { matchesFileSignature, SIGNATURE_CHECK_BYTE_LENGTH } from './lib/fileSignature'
import { UnauthorizedError, verifyFirebaseIdToken } from './lib/auth'
import { getComplaintAttachmentKeys, isActiveStaff } from './lib/firestoreAuth'
import { deleteObject, presignDownload, presignUpload, readObjectHead } from './lib/s3'
import { corsHeaders } from './lib/cors'

/**
 * The one trusted backend this app has (see docs/FIREBASE_SETUP.md and
 * README.md's "no Cloud Functions on the free plan" note). Deployed as a
 * Neon Function — Node.js, no server to manage — purely to do the two
 * things a static Firebase SPA structurally cannot do safely on its own:
 * mint short-lived, narrowly-scoped credentials into a private object
 * store, and gate staff-only downloads. It never touches Firestore
 * writes — the app keeps writing complaint documents straight from the
 * client through firestore.rules, exactly as it already did before this
 * feature existed.
 */

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Set it with ` +
        `\`neon functions deploy attachments --env ${name}=...\` — see README.md.`,
    )
  }
  return value
}

const app = new Hono()

app.use('*', async (c, next) => {
  const headers = corsHeaders(c.req.header('origin') ?? null)
  for (const [key, value] of Object.entries(headers)) c.header(key, value)
  if (c.req.method === 'OPTIONS') return c.body(null, 204)
  await next()
})

app.get('/', (c) => c.json({ ok: true }))

app.post('/uploads/presign', async (c) => {
  const projectId = requireEnv('FIREBASE_PROJECT_ID')
  try {
    // Any signed-in Firebase session (anonymous customers included) may
    // request an upload URL — that matches firestore.rules, where any
    // anonymous session may create a complaint. There's nothing to
    // authorize beyond "this is a real app session" at this point, since
    // the complaint the files belong to doesn't exist yet.
    await verifyFirebaseIdToken(c.req.raw, projectId)
  } catch (error) {
    if (error instanceof UnauthorizedError) return c.json({ error: error.message }, 401)
    throw error
  }

  const body = await c.req.json().catch(() => null)
  const complaintId = typeof body?.complaintId === 'string' ? body.complaintId : ''
  const contentType = typeof body?.contentType === 'string' ? body.contentType : ''
  const sizeBytes = typeof body?.sizeBytes === 'number' ? body.sizeBytes : NaN

  // complaintId becomes part of the storage key path below — restricting
  // it to Firestore auto-ID-shaped characters (no '/', no '..') is what
  // rules out path traversal or writing into another complaint's folder.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(complaintId)) {
    return c.json({ error: 'invalid_complaint_id' }, 400)
  }

  const extension = extensionForMimeType(contentType)
  if (!extension || !ALLOWED_MIME_TYPES.includes(contentType)) {
    return c.json(
      { error: 'unsupported_type', message: 'This file type is not supported.' },
      400,
    )
  }

  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
    return c.json({ error: 'empty_file', message: 'The selected file is empty.' }, 400)
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return c.json(
      { error: 'file_too_large', message: 'This file exceeds the 10 MB file limit.' },
      400,
    )
  }

  const storageObjectKey = `complaints/${complaintId}/${crypto.randomUUID()}.${extension}`
  const { url, expiresInSeconds } = await presignUpload({
    key: storageObjectKey,
    contentType,
    contentLength: sizeBytes,
  })

  return c.json({ uploadUrl: url, storageObjectKey, expiresInSeconds })
})

/**
 * Uploads never pass through this function's own runtime (the browser PUTs
 * straight to Neon Object Storage using the presigned URL above), which is
 * what keeps a 50MB submission from ever being buffered in application
 * memory here. That means the *type* is only truly verified after the
 * fact: this endpoint re-reads a small ranged slice of the object Neon
 * Object Storage actually received and checks its magic bytes for real,
 * deleting the object immediately on a mismatch instead of trusting the
 * extension/Content-Type the browser declared.
 */
app.post('/uploads/confirm', async (c) => {
  const projectId = requireEnv('FIREBASE_PROJECT_ID')
  try {
    await verifyFirebaseIdToken(c.req.raw, projectId)
  } catch (error) {
    if (error instanceof UnauthorizedError) return c.json({ error: error.message }, 401)
    throw error
  }

  const body = await c.req.json().catch(() => null)
  const key = typeof body?.key === 'string' ? body.key : ''
  const keyMatch = /^complaints\/[A-Za-z0-9_-]+\/[0-9a-f-]{36}\.([a-z0-9]+)$/.exec(key)
  if (!keyMatch) return c.json({ error: 'invalid_key' }, 400)

  const extension = keyMatch[1]
  if (!extension || !isAllowedExtension(extension)) {
    return c.json({ error: 'invalid_key' }, 400)
  }

  const head = await readObjectHead(key, SIGNATURE_CHECK_BYTE_LENGTH)
  if (!head) return c.json({ error: 'not_found' }, 404)

  if (!matchesFileSignature(head, extension)) {
    await deleteObject(key)
    return c.json(
      {
        error: 'signature_mismatch',
        message: 'The file contents do not match the selected file type.',
      },
      422,
    )
  }

  return c.json({ ok: true })
})

/**
 * Best-effort cleanup for uploads abandoned mid-submission (the customer's
 * complaint create either failed or was never attempted). These objects
 * are private and unreachable without a matching attachment record on a
 * real complaint document, so an unclaimed object is wasted storage, not a
 * confidentiality risk — this endpoint exists for hygiene, not security.
 */
app.post('/uploads/cleanup', async (c) => {
  const projectId = requireEnv('FIREBASE_PROJECT_ID')
  try {
    await verifyFirebaseIdToken(c.req.raw, projectId)
  } catch (error) {
    if (error instanceof UnauthorizedError) return c.json({ error: error.message }, 401)
    throw error
  }

  const body = await c.req.json().catch(() => null)
  const keys = Array.isArray(body?.keys) ? body.keys : []
  const keyPattern = /^complaints\/[A-Za-z0-9_-]+\/[0-9a-f-]{36}\.[a-z0-9]+$/
  const validKeys = keys
    .filter((k: unknown): k is string => typeof k === 'string' && keyPattern.test(k))
    .slice(0, 20)

  await Promise.allSettled(validKeys.map((key: string) => deleteObject(key)))

  return c.body(null, 204)
})

app.get('/downloads/presign', async (c) => {
  const projectId = requireEnv('FIREBASE_PROJECT_ID')
  let user
  try {
    user = await verifyFirebaseIdToken(c.req.raw, projectId)
  } catch (error) {
    if (error instanceof UnauthorizedError) return c.json({ error: error.message }, 401)
    throw error
  }

  const complaintId = c.req.query('complaintId') ?? ''
  const key = c.req.query('key') ?? ''
  if (!complaintId || !key) return c.json({ error: 'missing_params' }, 400)

  // Bearer-token identity alone doesn't grant access — the caller must be
  // active staff, re-checked fresh against firestore.rules on every call
  // (never cached), exactly matching what the staff dashboard itself
  // requires to read a complaint.
  const authorizedToken = c.req.header('authorization')!.slice(7).trim()
  const [staff, attachmentKeys] = await Promise.all([
    isActiveStaff(projectId, user.uid, authorizedToken),
    getComplaintAttachmentKeys(projectId, complaintId, authorizedToken),
  ])

  if (!staff) return c.json({ error: 'forbidden' }, 403)
  if (attachmentKeys === null) return c.json({ error: 'not_found' }, 404)
  if (!attachmentKeys.includes(key)) return c.json({ error: 'not_found' }, 404)

  const { url, expiresInSeconds } = await presignDownload(key)
  return c.json({ downloadUrl: url, expiresInSeconds })
})

export default app

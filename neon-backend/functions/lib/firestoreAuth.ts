/**
 * Authorization for this function is deliberately NOT re-implemented here.
 * This app has exactly one access-control layer — firestore.rules — and
 * duplicating "is this uid an active staff member" in a second place would
 * mean two definitions of "staff" that can drift out of sync. Instead,
 * every check below is a plain Firestore REST read made *with the caller's
 * own Firebase ID token*, so the existing rules decide success or failure
 * exactly as they would for the app's own Firestore SDK calls. No service
 * account, no Admin SDK, no secret beyond the caller's own token is needed.
 */

const FIRESTORE_REST_BASE = 'https://firestore.googleapis.com/v1'

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { booleanValue: boolean }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } }
  | { nullValue: null }

interface FirestoreDocument {
  fields?: Record<string, FirestoreValue>
}

function decodeValue(value: FirestoreValue | undefined): unknown {
  if (!value) return undefined
  if ('stringValue' in value) return value.stringValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('booleanValue' in value) return value.booleanValue
  if ('nullValue' in value) return null
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decodeValue)
  if ('mapValue' in value) return decodeFields(value.mapValue.fields)
  return undefined
}

function decodeFields(
  fields: Record<string, FirestoreValue> | undefined,
): Record<string, unknown> {
  if (!fields) return {}
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(fields)) {
    result[key] = decodeValue(value)
  }
  return result
}

async function getDocumentAsCaller(
  projectId: string,
  path: string,
  callerIdToken: string,
): Promise<Record<string, unknown> | null> {
  const response = await fetch(
    `${FIRESTORE_REST_BASE}/projects/${projectId}/databases/(default)/documents/${path}`,
    { headers: { Authorization: `Bearer ${callerIdToken}` } },
  )

  if (response.status === 404) return null
  if (!response.ok) return null // 403/permission-denied — treat identically to "not authorized"

  const doc = (await response.json()) as FirestoreDocument
  return decodeFields(doc.fields)
}

/**
 * Mirrors firestore.rules' isActiveStaff(): reading a caller's own
 * staffUsers/{uid} document is allowed for any signed-in user, so if this
 * read succeeds and the document says active:true, they're active staff —
 * exactly as the rules would decide it.
 */
export async function isActiveStaff(
  projectId: string,
  uid: string,
  callerIdToken: string,
): Promise<boolean> {
  const staffDoc = await getDocumentAsCaller(
    projectId,
    `staffUsers/${uid}`,
    callerIdToken,
  )
  return staffDoc?.['active'] === true
}

/**
 * Reads a complaint's attachments array using the caller's own token —
 * firestore.rules only allows `get` on complaints to active staff, so a
 * successful read here already proves staff authorization; the returned
 * key list is then used to confirm the requested object actually belongs
 * to this complaint (never trust a client-supplied key/complaintId pairing
 * on its own).
 */
export async function getComplaintAttachmentKeys(
  projectId: string,
  complaintId: string,
  callerIdToken: string,
): Promise<string[] | null> {
  const complaintDoc = await getDocumentAsCaller(
    projectId,
    `complaints/${complaintId}`,
    callerIdToken,
  )
  if (!complaintDoc) return null

  const attachments = complaintDoc['attachments']
  if (!Array.isArray(attachments)) return []

  return attachments
    .map((a) =>
      a && typeof a === 'object'
        ? (a as Record<string, unknown>)['storageObjectKey']
        : undefined,
    )
    .filter((key): key is string => typeof key === 'string')
}

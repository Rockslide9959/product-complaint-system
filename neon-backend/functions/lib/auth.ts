import { createRemoteJWKSet, jwtVerify } from 'jose'

/**
 * Verifies a Firebase Auth ID token the same way the Firebase Admin SDK
 * would, but without needing a service-account secret in this function:
 * Google publishes the signing keys for Firebase ID tokens at a public
 * JWKS endpoint, so the signature, issuer and audience can be checked
 * directly. See
 * https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 *
 * This only proves "a real signed-in Firebase user made this request, and
 * this is their uid" — it does NOT prove they're staff. Staff-only
 * endpoints layer an additional check on top (see firestoreAuth.ts), which
 * reuses this app's existing firestore.rules as the single source of truth
 * for who counts as staff, instead of duplicating that logic here.
 */

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null

function getJwks() {
  jwks ??= createRemoteJWKSet(new URL(FIREBASE_JWKS_URL))
  return jwks
}

export interface VerifiedFirebaseUser {
  uid: string
  isAnonymous: boolean
}

export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

export function extractBearerToken(request: Request): string {
  const header = request.headers.get('authorization')
  if (!header?.toLowerCase().startsWith('bearer ')) {
    throw new UnauthorizedError('Missing bearer token')
  }
  const token = header.slice(7).trim()
  if (!token) throw new UnauthorizedError('Missing bearer token')
  return token
}

export async function verifyFirebaseIdToken(
  request: Request,
  firebaseProjectId: string,
): Promise<VerifiedFirebaseUser> {
  const token = extractBearerToken(request)

  let payload
  try {
    ;({ payload } = await jwtVerify(token, getJwks(), {
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
    }))
  } catch {
    throw new UnauthorizedError('Invalid or expired token')
  }

  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    throw new UnauthorizedError('Token missing subject')
  }

  const firebaseClaim = payload['firebase']
  const signInProvider =
    firebaseClaim &&
    typeof firebaseClaim === 'object' &&
    'sign_in_provider' in firebaseClaim
      ? (firebaseClaim as { sign_in_provider?: unknown }).sign_in_provider
      : undefined

  return { uid: payload.sub, isAnonymous: signInProvider === 'anonymous' }
}

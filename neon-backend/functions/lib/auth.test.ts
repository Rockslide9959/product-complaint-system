import { describe, expect, it } from 'vitest'
import { extractBearerToken, UnauthorizedError, verifyFirebaseIdToken } from './auth'

function requestWithAuth(header: string | null): Request {
  const headers = new Headers()
  if (header !== null) headers.set('authorization', header)
  return new Request('https://example.com/uploads/presign', { headers })
}

describe('extractBearerToken', () => {
  it('extracts the token from a well-formed bearer header', () => {
    expect(extractBearerToken(requestWithAuth('Bearer abc.def.ghi'))).toBe('abc.def.ghi')
  })

  it('throws UnauthorizedError when the header is missing', () => {
    expect(() => extractBearerToken(requestWithAuth(null))).toThrow(UnauthorizedError)
  })

  it('throws UnauthorizedError when the header has no bearer prefix', () => {
    expect(() => extractBearerToken(requestWithAuth('abc.def.ghi'))).toThrow(
      UnauthorizedError,
    )
  })

  it('throws UnauthorizedError when the bearer token is empty', () => {
    expect(() => extractBearerToken(requestWithAuth('Bearer '))).toThrow(
      UnauthorizedError,
    )
  })

  it('is case-insensitive on the "Bearer" prefix', () => {
    expect(extractBearerToken(requestWithAuth('bearer xyz'))).toBe('xyz')
  })
})

describe('verifyFirebaseIdToken', () => {
  it('rejects a request with no token before ever contacting the JWKS endpoint', async () => {
    // No network mocking here on purpose — extractBearerToken throws before
    // jose ever gets a chance to fetch Google's public keys, so this stays
    // a fast, offline unit test.
    await expect(
      verifyFirebaseIdToken(requestWithAuth(null), 'demo-project'),
    ).rejects.toThrow(UnauthorizedError)
  })

  it('rejects a malformed (non-JWT) token', async () => {
    await expect(
      verifyFirebaseIdToken(requestWithAuth('Bearer not-a-real-jwt'), 'demo-project'),
    ).rejects.toThrow(UnauthorizedError)
  })
})

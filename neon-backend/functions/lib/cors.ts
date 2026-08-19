/**
 * Restricts responses to a known set of app origins rather than `*`. CORS
 * doesn't stop a non-browser caller with a valid bearer token, but it does
 * stop some other website's script from riding a signed-in user's token if
 * it ever ended up reachable from that page — cheap defense-in-depth on
 * top of the real authorization checks in auth.ts/firestoreAuth.ts.
 *
 * Configure via the ALLOWED_ORIGINS env var (comma-separated), set with
 * `neon functions deploy attachments --env ALLOWED_ORIGINS=...` — see
 * README.md.
 */
export function getAllowedOrigins(): string[] {
  const raw = process.env['ALLOWED_ORIGINS'] ?? ''
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

export function corsHeaders(requestOrigin: string | null): Record<string, string> {
  const allowed = getAllowedOrigins()
  const origin =
    requestOrigin && allowed.includes(requestOrigin) ? requestOrigin : allowed[0]

  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  }
  if (origin) headers['Access-Control-Allow-Origin'] = origin
  return headers
}

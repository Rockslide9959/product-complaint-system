/**
 * The original filename is stored purely for display — it is never used as
 * or derived into a storage path (see storageObjectKey, which is always a
 * server-minted GUID). Still worth sanitizing before it goes anywhere near
 * Firestore or the staff UI: strips any path segments a browser might
 * report and control characters that could look odd or break layout.
 */
export function sanitizeFileName(name: string): string {
  const withoutPath = name.split(/[/\\]/).pop() ?? name
  // eslint-disable-next-line no-control-regex
  const withoutControlChars = withoutPath.replace(/[\x00-\x1f\x7f]/g, '')
  const trimmed = withoutControlChars.trim()
  return (trimmed || 'file').slice(0, 255)
}

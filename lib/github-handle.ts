export function extractGitHubHandle(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''

  const urlMatch = trimmed.match(/github\.com\/([^/?#\s]+)/i)
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1].replace(/[^a-zA-Z0-9-]/g, '').slice(0, 39)
  }

  return trimmed
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .slice(0, 39)
}

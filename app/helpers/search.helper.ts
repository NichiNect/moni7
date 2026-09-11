/**
 * Search helper utilities. Pure functions with no business domain logic.
 */

/**
 * Normalizes keyword string for comparison (lowercased, trimmed, collapsed whitespace).
 */
export function normalizeKeyword(query: string): string {
  if (!query) return ''
  return query
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * Compares source text with query keyword tolerantly.
 * Matches if all terms in query are present in the source.
 */
export function compareKeyword(source: string, query: string): boolean {
  const normalizedSource = normalizeKeyword(source)
  const normalizedQuery = normalizeKeyword(query)

  if (!normalizedQuery) return true
  if (!normalizedSource) return false

  const terms = normalizedQuery.split(' ').filter(Boolean)
  return terms.every((term) => normalizedSource.includes(term))
}

/**
 * Escapes characters with special meaning in regex.
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Escapes HTML characters to prevent XSS when rendering highlighted snippets.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

/**
 * Generates an HTML string highlighting occurrences of query keyword inside source text.
 * Escapes text for XSS safety and wraps matches with a subtle styled <mark> tag.
 */
export function highlightKeyword(
  text: string,
  query: string,
  highlightClass = 'bg-brand-50 text-brand-700 font-semibold px-1 py-0.5 rounded'
): string {
  if (!text) return ''
  if (!query || !query.trim()) return escapeHtml(text)

  const escapedText = escapeHtml(text)
  const terms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(escapeRegex)

  if (terms.length === 0) return escapedText

  const pattern = new RegExp(`(${terms.join('|')})`, 'gi')
  return escapedText.replace(pattern, `<mark class="${highlightClass}">$1</mark>`)
}

/**
 * Debounce helper function with cancel support.
 */
export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  delay = 300
): ((...args: Parameters<T>) => void) & { cancel: () => void } {
  let timer: ReturnType<typeof globalThis.setTimeout> | null = null

  const debounced = (...args: Parameters<T>) => {
    if (timer) globalThis.clearTimeout(timer)
    timer = globalThis.setTimeout(() => {
      fn(...args)
    }, delay)
  }

  debounced.cancel = () => {
    if (timer) {
      globalThis.clearTimeout(timer)
      timer = null
    }
  }

  return debounced
}

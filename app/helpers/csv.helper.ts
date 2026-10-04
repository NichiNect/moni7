/**
 * Pure CSV utility functions for Moni7.
 * Handles line parsing, value escaping, and browser file download with UTF-8 BOM.
 */

/**
 * Escapes CSV field values. Wraps strings containing commas, quotes, or newlines in double quotes.
 */
export function escapeCsvField(val: string | number | boolean | undefined | null): string {
  if (val === null || val === undefined) return ''
  const str = String(val)
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Parses a single CSV line handling quotes, escaped quotes, and customizable delimiter.
 */
export function parseCsvLine(line: string, delimiter: string = ','): string[] {
  const result: string[] = []
  let cur = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(cur.trim())
      cur = ''
    } else if (char !== undefined) {
      cur += char
    }
  }
  result.push(cur.trim())
  return result
}

/**
 * Browser helper to trigger CSV file download with UTF-8 BOM (`\uFEFF`) for Excel compatibility.
 */
export function downloadCsvFile(filename: string, csvContent: string): void {
  if (typeof window === 'undefined') return
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

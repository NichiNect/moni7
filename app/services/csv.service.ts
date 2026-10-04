import { getTransactions, createTransaction } from './transaction.service'
import { getAccounts } from './account.service'
import { getCategories } from './category.service'
import { getGoals } from './goal.service'
import { getLoans } from './loan.service'
import type { CategoryInterface, CategoryType } from '@/models/category.model'
import { escapeCsvField, parseCsvLine, downloadCsvFile } from '@/helpers/csv.helper'
import moment from 'moment'

export { downloadCsvFile }

export type CsvExportPeriod = '1_month' | '3_months' | 'all' | 'custom'
export type ExportPeriod = CsvExportPeriod

export interface CsvExportOptions {
  period?: CsvExportPeriod
  startDate?: number | string
  endDate?: number | string
  userName?: string
}

export interface CsvParsedRow {
  rowNumber: number
  dateStr: string
  timestamp: number
  type: CategoryType
  categoryName: string
  accountName: string
  amount: number
  description: string
  isValid: boolean
  isDuplicate: boolean
  errorMessage?: string
}

export interface CsvPreviewResult {
  totalRows: number
  validRows: number
  invalidRows: number
  duplicateRows: number
  previewRows: CsvParsedRow[] // Max 20 rows
  allParsedRows: CsvParsedRow[]
  errors: Array<{ row: number; field: string; message: string }>
}

export interface CsvImportSummary {
  importedCount: number
  skippedCount: number
  duplicateCount: number
  failedCount: number
  errors: string[]
}

/**
 * Filter transactions by period or date range.
 */
function filterTransactionsByPeriod(
  transactions: Awaited<ReturnType<typeof getTransactions>>,
  options?: CsvExportOptions
) {
  if (!options || !options.period || options.period === 'all') {
    return transactions
  }

  const now = moment()
  if (options.period === '1_month') {
    const oneMonthAgo = now.clone().subtract(1, 'month').startOf('day').valueOf()
    return transactions.filter((t) => t.transaction_date >= oneMonthAgo)
  }

  if (options.period === '3_months') {
    const threeMonthsAgo = now.clone().subtract(3, 'months').startOf('day').valueOf()
    return transactions.filter((t) => t.transaction_date >= threeMonthsAgo)
  }

  if (options.period === 'custom') {
    const startTs = options.startDate
      ? typeof options.startDate === 'number'
        ? options.startDate
        : moment(options.startDate).startOf('day').valueOf()
      : undefined
    const endTs = options.endDate
      ? typeof options.endDate === 'number'
        ? options.endDate
        : moment(options.endDate).endOf('day').valueOf()
      : undefined

    return transactions.filter((t) => {
      if (startTs && t.transaction_date < startTs) return false
      if (endTs && t.transaction_date > endTs) return false
      return true
    })
  }

  return transactions
}

/**
 * Exports transactions for a user to CSV string with optional period filtering.
 */
export async function exportTransactionsToCsv(
  userId: number,
  options?: CsvExportOptions
): Promise<{ content: string; filename: string }> {
  let transactions = await getTransactions(userId)
  transactions = filterTransactionsByPeriod(transactions, options)

  const accounts = await getAccounts(userId)
  const categories = await getCategories(userId)

  const accountMap = new Map(
    accounts
      .filter((a): a is typeof a & { id: number } => a.id !== undefined)
      .map((a) => [a.id, a.name])
  )
  const categoryMap = new Map(
    categories
      .filter((c): c is typeof c & { id: number } => c.id !== undefined)
      .map((c) => [c.id, c.name])
  )

  const headers = ['ID', 'Tanggal', 'Tipe', 'Kategori', 'Dompet', 'Jumlah', 'Catatan']
  const rows: string[][] = [headers]

  for (const t of transactions) {
    const dateStr = moment(t.transaction_date).format('YYYY-MM-DD HH:mm:ss')
    const categoryName = categoryMap.get(t.category_id) || 'Uncategorized'
    const accountName = accountMap.get(t.account_id) || 'Unknown'

    rows.push([
      escapeCsvField(t.id ?? ''),
      escapeCsvField(dateStr),
      escapeCsvField(t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
      escapeCsvField(categoryName),
      escapeCsvField(accountName),
      escapeCsvField(t.amount),
      escapeCsvField(t.description)
    ])
  }

  const userSlug = options?.userName ? `-${options.userName.toLowerCase().replace(/\s+/g, '_')}` : ''
  const periodLabel = options?.period && options.period !== 'all' ? `-${options.period}` : ''
  const filename = `Transactions${userSlug}${periodLabel}-${moment().format('YYYY-MM-DD')}.csv`

  return {
    content: rows.map((r) => r.join(',')).join('\n'),
    filename
  }
}

/**
 * Exports user accounts to CSV string.
 */
export async function exportAccountsToCsv(
  userId: number,
  options?: { userName?: string }
): Promise<{ content: string; filename: string }> {
  const accounts = await getAccounts(userId)

  const headers = ['ID', 'Nama Dompet', 'Saldo', 'Default', 'Tgl Dibuat']
  const rows: string[][] = [headers]

  for (const a of accounts) {
    const dateStr = moment(a.created_at).format('YYYY-MM-DD HH:mm:ss')
    rows.push([
      escapeCsvField(a.id ?? ''),
      escapeCsvField(a.name),
      escapeCsvField(a.balance),
      escapeCsvField(a.is_default ? 'Ya' : 'Tidak'),
      escapeCsvField(dateStr)
    ])
  }

  const userSlug = options?.userName ? `-${options.userName.toLowerCase().replace(/\s+/g, '_')}` : ''
  const filename = `Accounts${userSlug}-${moment().format('YYYY-MM-DD')}.csv`

  return {
    content: rows.map((r) => r.join(',')).join('\n'),
    filename
  }
}

/**
 * Exports all user categories to CSV string.
 */
export async function exportCategoriesToCsv(
  userId: number,
  options?: { userName?: string }
): Promise<{ content: string; filename: string }> {
  const categories = await getCategories(userId)
  const categoryMap = new Map<number, string>(
    categories
      .filter((c): c is typeof c & { id: number } => c.id !== undefined)
      .map((c) => [c.id, c.name])
  )

  const headers = ['ID', 'Nama Kategori', 'Tipe', 'Induk Kategori', 'Ikon', 'Warna', 'Tgl Dibuat']
  const rows: string[][] = [headers]

  for (const c of categories) {
    const dateStr = moment(c.created_at).format('YYYY-MM-DD HH:mm:ss')
    const parentName = c.parent_id ? (categoryMap.get(c.parent_id) || '') : ''
    rows.push([
      escapeCsvField(c.id ?? ''),
      escapeCsvField(c.name),
      escapeCsvField(c.type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
      escapeCsvField(parentName),
      escapeCsvField(c.icon),
      escapeCsvField(c.color),
      escapeCsvField(dateStr)
    ])
  }

  const userSlug = options?.userName ? `-${options.userName.toLowerCase().replace(/\s+/g, '_')}` : ''
  const filename = `Categories${userSlug}-${moment().format('YYYY-MM-DD')}.csv`

  return {
    content: rows.map((r) => r.join(',')).join('\n'),
    filename
  }
}

/**
 * Exports all user goals to CSV string.
 */
export async function exportGoalsToCsv(
  userId: number,
  options?: { userName?: string }
): Promise<{ content: string; filename: string }> {
  const goals = await getGoals(userId)

  const headers = ['ID', 'Nama Target', 'Target Amount', 'Terkumpul', 'Sisa', 'Status', 'Target Tanggal', 'Ikon', 'Warna']
  const rows: string[][] = [headers]

  for (const g of goals) {
    const remaining = Math.max(0, g.target_amount - g.current_amount)
    const status = g.completed || g.current_amount >= g.target_amount ? 'Selesai' : 'Aktif'
    const targetDateStr = g.target_date ? moment(g.target_date).format('YYYY-MM-DD') : '-'

    rows.push([
      escapeCsvField(g.id ?? ''),
      escapeCsvField(g.title),
      escapeCsvField(g.target_amount),
      escapeCsvField(g.current_amount),
      escapeCsvField(remaining),
      escapeCsvField(status),
      escapeCsvField(targetDateStr),
      escapeCsvField(g.icon || 'fa-piggy-bank'),
      escapeCsvField(g.color || '#3b82f6')
    ])
  }

  const userSlug = options?.userName ? `-${options.userName.toLowerCase().replace(/\s+/g, '_')}` : ''
  const filename = `Goals${userSlug}-${moment().format('YYYY-MM-DD')}.csv`

  return {
    content: rows.map((r) => r.join(',')).join('\n'),
    filename
  }
}

/**
 * Exports all user loans to CSV string.
 */
export async function exportLoansToCsv(
  userId: number,
  options?: { userName?: string }
): Promise<{ content: string; filename: string }> {
  const loans = await getLoans(userId)

  const headers = ['ID', 'Tipe', 'Nama Kontak', 'Total Nominal', 'Sudah Dibayar', 'Sisa', 'Status', 'Tgl Transaksi', 'Jatuh Tempo', 'Keterangan']
  const rows: string[][] = [headers]

  for (const l of loans) {
    const loanDateStr = moment(l.loan_date).format('YYYY-MM-DD')
    const dueDateStr = l.due_date ? moment(l.due_date).format('YYYY-MM-DD') : '-'
    const typeLabel = l.type === 'receivable' ? 'Piutang' : 'Hutang'
    const statusLabel = l.remaining_amount <= 0 ? 'Lunas' : (l.due_date && l.due_date < Date.now() ? 'Jatuh Tempo' : 'Aktif')

    rows.push([
      escapeCsvField(l.id ?? ''),
      escapeCsvField(typeLabel),
      escapeCsvField(l.name),
      escapeCsvField(l.total_amount),
      escapeCsvField(l.paid_amount),
      escapeCsvField(l.remaining_amount),
      escapeCsvField(statusLabel),
      escapeCsvField(loanDateStr),
      escapeCsvField(dueDateStr),
      escapeCsvField(l.description || '')
    ])
  }

  const userSlug = options?.userName ? `-${options.userName.toLowerCase().replace(/\s+/g, '_')}` : ''
  const filename = `Loans${userSlug}-${moment().format('YYYY-MM-DD')}.csv`

  return {
    content: rows.map((r) => r.join(',')).join('\n'),
    filename
  }
}

/**
 * Resolves a category by exact name or hierarchical path (e.g. "Transportasi > Bensin & BBM" or "Bensin & BBM").
 */
function resolveCategoryByName(
  rawName: string,
  categoryByName: Map<string, CategoryInterface>,
  defaultCategory?: CategoryInterface
): CategoryInterface | undefined {
  const clean = rawName.toLowerCase().trim()
  if (!clean) return defaultCategory

  // 1. Exact match
  if (categoryByName.has(clean)) {
    return categoryByName.get(clean)
  }

  // 2. Check breadcrumb separators '->', '>', '›', ':'
  for (const sep of ['->', '>', '›', ':']) {
    if (rawName.includes(sep)) {
      const subName = rawName.split(sep).pop()?.trim().toLowerCase()
      if (subName && categoryByName.has(subName)) {
        return categoryByName.get(subName)
      }
    }
  }

  // 3. Longest suffix match (e.g. "Makanan / Sarapan / Makan Siang" where subcategory is "Sarapan / Makan Siang")
  const sortedNames = [...categoryByName.keys()].sort((a, b) => b.length - a.length)
  for (const catName of sortedNames) {
    if (clean.endsWith(catName)) {
      return categoryByName.get(catName)
    }
  }

  return defaultCategory
}

/**
 * Parses and validates CSV content for preview before executing import.
 * Detects duplicates against existing user transactions.
 */
export async function parseAndValidateTransactionCsv(
  userId: number,
  csvContent: string
): Promise<CsvPreviewResult> {
  const cleanContent = csvContent.replace(/^\uFEFF/, '')
  const lines = cleanContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (lines.length <= 1) {
    throw new Error('File CSV kosong atau tidak memiliki baris data')
  }

  const [accounts, categories, existingTransactions] = await Promise.all([
    getAccounts(userId),
    getCategories(userId),
    getTransactions(userId)
  ])

  if (accounts.length === 0) {
    throw new Error('Belum ada dompet/akun aktif. Harap buat dompet terlebih dahulu.')
  }

  if (categories.length === 0) {
    throw new Error('Belum ada kategori aktif. Harap inisialisasi kategori terlebih dahulu.')
  }

  const fallbackAccount = accounts[0]
  const fallbackCategory = categories[0]
  if (!fallbackAccount || !fallbackCategory) {
    throw new Error('Akun atau kategori aktif tidak ditemukan')
  }

  const defaultAccount = accounts.find((a) => a.is_default) ?? fallbackAccount
  const accountByName = new Map(accounts.map((a) => [a.name.toLowerCase().trim(), a]))
  const categoryByName = new Map<string, CategoryInterface>(
    categories.map((c) => [c.name.toLowerCase().trim(), c])
  )
  const defaultCategory = fallbackCategory

  // Detect delimiter from header (handles standard comma and Indonesian/European semicolon)
  const headerLine = lines[0] ?? ''
  const delimiter = headerLine.split(';').length > headerLine.split(',').length ? ';' : ','

  // Create a lookup set for duplicate detection: `date(YYYY-MM-DD)|type|amount|accountId|categoryId|description`
  const existingTxSet = new Set(
    existingTransactions.map((t) => {
      const dateKey = moment(t.transaction_date).format('YYYY-MM-DD')
      return `${dateKey}|${t.type}|${t.amount}|${t.account_id}|${t.category_id}|${(t.description || '').toLowerCase().trim()}`
    })
  )

  const allParsedRows: CsvParsedRow[] = []
  const errors: Array<{ row: number; field: string; message: string }> = []
  let validCount = 0
  let invalidCount = 0
  let duplicateCount = 0

  // Header is index 0, data starts at index 1
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    if (!line) continue

    const rowNum = i + 1
    const cols = parseCsvLine(line, delimiter)

    if (cols.length < 5) {
      invalidCount++
      const msg = `Jumlah kolom kurang (hanya ${cols.length} dari minimal 5 kolom)`
      errors.push({ row: rowNum, field: 'Kolom', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        dateStr: '',
        timestamp: 0,
        type: 'expense',
        categoryName: '',
        accountName: '',
        amount: 0,
        description: '',
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    // Expected order: [ID, Tanggal, Tipe, Kategori, Dompet, Jumlah, Catatan]
    const rawDate = cols[1] || ''
    const rawType = (cols[2] || '').toLowerCase().trim()
    const rawCategory = cols[3] || ''
    const rawAccount = cols[4] || ''
    const rawAmount = cols[5] || ''
    const description = cols[6] || ''

    // 1. Amount validation
    const parsedAmount = Math.abs(parseInt(rawAmount.replace(/[^\d]/g, ''), 10))
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      invalidCount++
      const msg = `Nominal "${rawAmount}" tidak valid atau kurang dari sama dengan 0`
      errors.push({ row: rowNum, field: 'Jumlah', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        dateStr: rawDate,
        timestamp: 0,
        type: 'expense',
        categoryName: rawCategory,
        accountName: rawAccount,
        amount: 0,
        description,
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    // 2. Type validation
    const type: CategoryType = rawType === 'income' || rawType === 'pemasukan' ? 'income' : 'expense'

    // 3. Date validation
    const dateMoment = moment(rawDate)
    const timestamp = dateMoment.isValid() ? dateMoment.valueOf() : Date.now()
    const dateStr = dateMoment.isValid() ? dateMoment.format('YYYY-MM-DD HH:mm') : moment().format('YYYY-MM-DD HH:mm')

    // 4. Category & Account resolve
    const account = accountByName.get(rawAccount.toLowerCase().trim()) || defaultAccount
    const category = resolveCategoryByName(rawCategory, categoryByName, defaultCategory)

    if (!account?.id || !category?.id) {
      invalidCount++
      const msg = 'Akun atau kategori tidak dapat dipetakan'
      errors.push({ row: rowNum, field: 'Akun/Kategori', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        dateStr,
        timestamp,
        type,
        categoryName: rawCategory || category?.name || '',
        accountName: rawAccount || account?.name || '',
        amount: parsedAmount,
        description,
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    // 5. Duplicate Check
    const dateKey = moment(timestamp).format('YYYY-MM-DD')
    const signature = `${dateKey}|${type}|${parsedAmount}|${account.id}|${category.id}|${description.toLowerCase().trim()}`
    const isDuplicate = existingTxSet.has(signature)

    if (isDuplicate) {
      duplicateCount++
    } else {
      validCount++
      // Add to set to avoid duplicating multiple times within the same CSV file
      existingTxSet.add(signature)
    }

    allParsedRows.push({
      rowNumber: rowNum,
      dateStr,
      timestamp,
      type,
      categoryName: category.name,
      accountName: account.name,
      amount: parsedAmount,
      description,
      isValid: true,
      isDuplicate
    })
  }

  return {
    totalRows: lines.length - 1,
    validRows: validCount,
    invalidRows: invalidCount,
    duplicateRows: duplicateCount,
    previewRows: allParsedRows.slice(0, 20),
    allParsedRows,
    errors
  }
}

/**
 * Executes the transaction import into IndexedDB using the validated rows.
 */
export async function executeTransactionImport(
  userId: number,
  rowsToImport: CsvParsedRow[]
): Promise<CsvImportSummary> {
  const accounts = await getAccounts(userId)
  const categories = await getCategories(userId)

  const fallbackAccount = accounts[0]
  const fallbackCategory = categories[0]
  if (!fallbackAccount || !fallbackCategory) {
    throw new Error('Akun atau kategori aktif tidak ditemukan')
  }

  const defaultAccount = accounts.find((a) => a.is_default) ?? fallbackAccount
  const accountByName = new Map(accounts.map((a) => [a.name.toLowerCase().trim(), a]))
  const categoryByName = new Map<string, CategoryInterface>(
    categories.map((c) => [c.name.toLowerCase().trim(), c])
  )
  const defaultCategory = fallbackCategory

  let importedCount = 0
  let skippedCount = 0
  let duplicateCount = 0
  let failedCount = 0
  const errors: string[] = []

  for (const row of rowsToImport) {
    if (!row.isValid) {
      skippedCount++
      continue
    }

    if (row.isDuplicate) {
      duplicateCount++
      skippedCount++
      continue
    }

    try {
      const account = accountByName.get(row.accountName.toLowerCase().trim()) || defaultAccount
      const category = resolveCategoryByName(row.categoryName, categoryByName, defaultCategory)

      if (!account?.id || !category?.id) {
        skippedCount++
        failedCount++
        errors.push(`Baris ${row.rowNumber}: Akun/Kategori tidak valid`)
        continue
      }

      await createTransaction({
        user_id: userId,
        account_id: account.id,
        category_id: category.id,
        type: row.type,
        amount: row.amount,
        description: row.description,
        transaction_date: row.timestamp || Date.now()
      })

      importedCount++
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan transaksi'
      errors.push(`Baris ${row.rowNumber}: ${msg}`)
      skippedCount++
      failedCount++
    }
  }

  return {
    importedCount,
    skippedCount,
    duplicateCount,
    failedCount,
    errors
  }
}

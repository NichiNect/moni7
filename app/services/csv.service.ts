import { getTransactions, createTransaction } from './transaction.service'
import { getTransfers, createTransfer } from './transfer.service'
import { getAccounts } from './account.service'
import { getCategories } from './category.service'
import { getGoals } from './goal.service'
import { getLoans } from './loan.service'
import type { CategoryInterface, CategoryType } from '@/models/category.model'
import type { TransferInterface, TransferType } from '@/models/transfer.model'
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
 * Filter transfers by specified period.
 */
function filterTransfersByPeriod(
  transfers: TransferInterface[],
  options?: CsvExportOptions
) {
  if (!options || !options.period || options.period === 'all') {
    return transfers
  }

  const now = moment()
  if (options.period === '1_month') {
    const oneMonthAgo = now.clone().subtract(1, 'month').startOf('day').valueOf()
    return transfers.filter((t) => t.transfer_date >= oneMonthAgo)
  }

  if (options.period === '3_months') {
    const threeMonthsAgo = now.clone().subtract(3, 'months').startOf('day').valueOf()
    return transfers.filter((t) => t.transfer_date >= threeMonthsAgo)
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

    return transfers.filter((t) => {
      if (startTs && t.transfer_date < startTs) return false
      if (endTs && t.transfer_date > endTs) return false
      return true
    })
  }

  return transfers
}

/**
 * Exports all user transfers to CSV string.
 */
export async function exportTransfersToCsv(
  userId: number,
  options?: CsvExportOptions
): Promise<{ content: string; filename: string }> {
  const [transfers, accounts, categories] = await Promise.all([
    getTransfers(userId),
    getAccounts(userId),
    getCategories(userId)
  ])

  const accountMap = new Map<number, string>(accounts.map((a) => [a.id ?? 0, a.name]))
  const categoryMap = new Map<number, string>(categories.map((c) => [c.id ?? 0, c.name]))

  const filtered = filterTransfersByPeriod(transfers, options)

  const headers = [
    'ID',
    'Tanggal',
    'Tipe Transfer',
    'Dompet Asal',
    'Dompet Tujuan',
    'Penerima',
    'Kategori',
    'Jumlah',
    'Biaya Admin',
    'Catatan'
  ]
  const rows: string[][] = [headers]

  for (const t of filtered) {
    const dateStr = moment(t.transfer_date).format('YYYY-MM-DD HH:mm:ss')
    const typeLabel = t.transfer_type === 'internal' ? 'Antar Dompet' : 'Ke Orang Lain'
    const fromName = accountMap.get(t.from_account_id) || 'Dompet Asal'
    const toName = t.to_account_id ? (accountMap.get(t.to_account_id) || '-') : '-'
    const recipient = t.recipient_name || '-'
    const catName = t.category_id ? (categoryMap.get(t.category_id) || '-') : '-'

    rows.push([
      escapeCsvField(t.id ?? ''),
      escapeCsvField(dateStr),
      escapeCsvField(typeLabel),
      escapeCsvField(fromName),
      escapeCsvField(toName),
      escapeCsvField(recipient),
      escapeCsvField(catName),
      escapeCsvField(t.amount),
      escapeCsvField(t.transfer_fee || 0),
      escapeCsvField(t.description || '')
    ])
  }

  const userSlug = options?.userName ? `-${options.userName.toLowerCase().replace(/\s+/g, '_')}` : ''
  const periodLabel = options?.period && options.period !== 'all' ? `-${options.period}` : ''
  const filename = `Transfers${userSlug}${periodLabel}-${moment().format('YYYY-MM-DD')}.csv`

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

export interface CsvTransferParsedRow {
  rowNumber: number
  dateStr: string
  timestamp: number
  transferType: TransferType
  fromAccountName: string
  toAccountName?: string
  recipientName?: string
  categoryName?: string
  amount: number
  transferFee: number
  description: string
  isValid: boolean
  isDuplicate: boolean
  errorMessage?: string
}

export interface CsvTransferPreviewResult {
  totalRows: number
  validRows: number
  invalidRows: number
  duplicateRows: number
  previewRows: CsvTransferParsedRow[]
  allParsedRows: CsvTransferParsedRow[]
  errors: { row: number; field: string; message: string }[]
}

/**
 * Parses and validates CSV content for transfer import.
 */
export async function parseAndValidateTransferCsv(
  userId: number,
  csvContent: string
): Promise<CsvTransferPreviewResult> {
  const cleanContent = csvContent.replace(/^\uFEFF/, '')
  const lines = cleanContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (lines.length <= 1) {
    throw new Error('File CSV kosong atau tidak memiliki baris data transfer')
  }

  const [accounts, categories, existingTransfers] = await Promise.all([
    getAccounts(userId),
    getCategories(userId, 'expense'),
    getTransfers(userId)
  ])

  if (accounts.length === 0) {
    throw new Error('Belum ada dompet/akun aktif. Harap buat dompet terlebih dahulu.')
  }

  const accountByName = new Map(accounts.map((a) => [a.name.toLowerCase().trim(), a]))
  const categoryByName = new Map<string, CategoryInterface>(
    categories.map((c) => [c.name.toLowerCase().trim(), c])
  )
  const defaultCategory = categories[0]

  const existingTransferSet = new Set<string>()
  for (const t of existingTransfers) {
    const dateKey = moment(t.transfer_date).format('YYYY-MM-DD')
    const key = `${dateKey}|${t.transfer_type}|${t.amount}|${t.from_account_id}|${t.to_account_id || ''}|${t.recipient_name || ''}`
    existingTransferSet.add(key)
  }

  const headerLine = lines[0] ?? ''
  const delimiter = headerLine.includes(';') ? ';' : ','

  const allParsedRows: CsvTransferParsedRow[] = []
  const errors: { row: number; field: string; message: string }[] = []
  let validCount = 0
  let invalidCount = 0
  let duplicateCount = 0

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i]
    if (!rawLine) continue

    const rowNum = i + 1
    const cols = parseCsvLine(rawLine, delimiter)

    if (cols.length < 5) {
      invalidCount++
      const msg = `Kolom tidak lengkap (ditemukan ${cols.length}, diharapkan minimal 5)`
      errors.push({ row: rowNum, field: 'Format', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        dateStr: '',
        timestamp: Date.now(),
        transferType: 'internal',
        fromAccountName: '',
        amount: 0,
        transferFee: 0,
        description: '',
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    const rawDate = cols[1]?.trim() || ''
    const rawType = cols[2]?.trim().toLowerCase() || ''
    const rawFromAccount = cols[3]?.trim() || ''
    const rawToAccount = cols[4]?.trim() || ''
    const rawRecipient = cols[5]?.trim() || ''
    const rawCategory = cols[6]?.trim() || ''
    const rawAmount = cols[7]?.trim() || ''
    const rawFee = cols[8]?.trim() || '0'
    const rawDesc = cols[9]?.trim() || ''

    const isExternal = rawType.includes('orang') || rawType.includes('external') || rawType.includes('luar')
    const transferType: TransferType = isExternal ? 'external' : 'internal'

    // Amount parse
    const parsedAmount = Math.round(Number(rawAmount.replace(/[^0-9.-]+/g, '')) || 0)
    const parsedFee = Math.round(Number(rawFee.replace(/[^0-9.-]+/g, '')) || 0)

    if (parsedAmount <= 0) {
      invalidCount++
      const msg = 'Nominal transfer harus lebih besar dari 0'
      errors.push({ row: rowNum, field: 'Jumlah', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        dateStr: rawDate,
        timestamp: Date.now(),
        transferType,
        fromAccountName: rawFromAccount,
        toAccountName: rawToAccount,
        recipientName: rawRecipient,
        categoryName: rawCategory,
        amount: 0,
        transferFee: parsedFee,
        description: rawDesc,
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    // Date
    const dateMoment = moment(rawDate)
    const timestamp = dateMoment.isValid() ? dateMoment.valueOf() : Date.now()
    const dateStr = dateMoment.isValid() ? dateMoment.format('YYYY-MM-DD HH:mm') : moment().format('YYYY-MM-DD HH:mm')

    // Account resolve
    const fromAccount = accountByName.get(rawFromAccount.toLowerCase().trim())
    if (!fromAccount?.id) {
      invalidCount++
      const msg = `Dompet asal "${rawFromAccount}" tidak ditemukan`
      errors.push({ row: rowNum, field: 'Dompet Asal', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        dateStr,
        timestamp,
        transferType,
        fromAccountName: rawFromAccount,
        amount: parsedAmount,
        transferFee: parsedFee,
        description: rawDesc,
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    let toAccount = null
    let category = null

    if (transferType === 'internal') {
      toAccount = accountByName.get(rawToAccount.toLowerCase().trim())
      if (!toAccount?.id) {
        invalidCount++
        const msg = `Dompet tujuan "${rawToAccount}" tidak ditemukan`
        errors.push({ row: rowNum, field: 'Dompet Tujuan', message: msg })
        allParsedRows.push({
          rowNumber: rowNum,
          dateStr,
          timestamp,
          transferType,
          fromAccountName: fromAccount.name,
          toAccountName: rawToAccount,
          amount: parsedAmount,
          transferFee: parsedFee,
          description: rawDesc,
          isValid: false,
          isDuplicate: false,
          errorMessage: msg
        })
        continue
      }
      if (toAccount.id === fromAccount.id) {
        invalidCount++
        const msg = 'Dompet asal dan tujuan tidak boleh sama'
        errors.push({ row: rowNum, field: 'Dompet Tujuan', message: msg })
        allParsedRows.push({
          rowNumber: rowNum,
          dateStr,
          timestamp,
          transferType,
          fromAccountName: fromAccount.name,
          toAccountName: toAccount.name,
          amount: parsedAmount,
          transferFee: parsedFee,
          description: rawDesc,
          isValid: false,
          isDuplicate: false,
          errorMessage: msg
        })
        continue
      }
    } else {
      if (!rawRecipient && !rawToAccount) {
        invalidCount++
        const msg = 'Nama penerima transfer eksternal harus diisi'
        errors.push({ row: rowNum, field: 'Penerima', message: msg })
        allParsedRows.push({
          rowNumber: rowNum,
          dateStr,
          timestamp,
          transferType,
          fromAccountName: fromAccount.name,
          amount: parsedAmount,
          transferFee: parsedFee,
          description: rawDesc,
          isValid: false,
          isDuplicate: false,
          errorMessage: msg
        })
        continue
      }
      category = resolveCategoryByName(rawCategory, categoryByName, defaultCategory)
    }

    const dateKey = moment(timestamp).format('YYYY-MM-DD')
    const finalRecipient = rawRecipient || (isExternal ? rawToAccount : '')
    const signature = `${dateKey}|${transferType}|${parsedAmount}|${fromAccount.id}|${toAccount?.id || ''}|${finalRecipient}`
    const isDuplicate = existingTransferSet.has(signature)

    if (isDuplicate) {
      duplicateCount++
    } else {
      validCount++
      existingTransferSet.add(signature)
    }

    allParsedRows.push({
      rowNumber: rowNum,
      dateStr,
      timestamp,
      transferType,
      fromAccountName: fromAccount.name,
      toAccountName: toAccount?.name,
      recipientName: finalRecipient,
      categoryName: category?.name,
      amount: parsedAmount,
      transferFee: Math.max(0, parsedFee),
      description: rawDesc,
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
 * Executes transfer import into IndexedDB using validated transfer rows.
 */
export async function executeTransferImport(
  userId: number,
  rowsToImport: CsvTransferParsedRow[]
): Promise<CsvImportSummary> {
  const [accounts, categories] = await Promise.all([
    getAccounts(userId),
    getCategories(userId, 'expense')
  ])

  const accountByName = new Map(accounts.map((a) => [a.name.toLowerCase().trim(), a]))
  const categoryByName = new Map(categories.map((c) => [c.name.toLowerCase().trim(), c]))
  const defaultCategory = categories[0]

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
      const fromAcc = accountByName.get(row.fromAccountName.toLowerCase().trim())
      if (!fromAcc?.id) {
        skippedCount++
        failedCount++
        errors.push(`Baris ${row.rowNumber}: Dompet asal tidak ditemukan`)
        continue
      }

      let toAccId: number | null = null
      let catId: number | null = null

      if (row.transferType === 'internal') {
        const toAcc = row.toAccountName ? accountByName.get(row.toAccountName.toLowerCase().trim()) : null
        if (!toAcc?.id) {
          skippedCount++
          failedCount++
          errors.push(`Baris ${row.rowNumber}: Dompet tujuan tidak ditemukan`)
          continue
        }
        toAccId = toAcc.id
      } else {
        const cat = row.categoryName
          ? resolveCategoryByName(row.categoryName, categoryByName, defaultCategory)
          : defaultCategory
        catId = cat?.id ?? null
      }

      await createTransfer({
        user_id: userId,
        transfer_type: row.transferType,
        from_account_id: fromAcc.id,
        to_account_id: toAccId,
        recipient_name: row.recipientName,
        category_id: catId,
        amount: row.amount,
        transfer_fee: row.transferFee,
        transfer_date: row.timestamp || Date.now(),
        description: row.description
      })

      importedCount++
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan transfer'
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

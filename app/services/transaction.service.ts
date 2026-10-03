import { STORES } from '@/config/database.config'
import type { TransactionInterface } from '@/models/transaction.model'
import type { CategoryInterface, CategoryType } from '@/models/category.model'
import {
  addToStore,
  updateInStore,
  deleteFromStore,
  getByIdFromStore,
  getAllFromStore
} from '@/helpers/indexed-db.helper'
import { findAccountById, updateAccountBalance } from './account.service'
import { findCategoryById, getCategories } from './category.service'
import { triggerDataRefresh } from '@/composables/useDataEvents'
import { compareKeyword } from '@/helpers/search.helper'
import moment from 'moment'

export interface TransactionFilterOptions {
  accountId?: number
  categoryId?: number
  type?: CategoryType
  startDate?: number
  endDate?: number
  minAmount?: number
  maxAmount?: number
  search?: string
  limit?: number
  offset?: number
}

/**
 * Validates transaction fields.
 */
async function validateTransaction(data: {
  account_id: number
  category_id: number
  amount: number
  type: CategoryType
  description: string
}) {
  if (!data.description || !data.description.trim()) {
    throw new Error('Deskripsi transaksi harus diisi')
  }

  if (data.description.trim().length > 100) {
    throw new Error('Deskripsi transaksi maksimal 100 karakter')
  }

  if (data.amount <= 0) {
    throw new Error('Jumlah transaksi harus lebih besar dari 0')
  }

  const account = await findAccountById(data.account_id)
  if (!account) {
    throw new Error('Akun / Dompet yang dipilih tidak ditemukan')
  }

  const category = await findCategoryById(data.category_id)
  if (!category) {
    throw new Error('Kategori yang dipilih tidak ditemukan')
  }

  if (category.type !== data.type) {
    throw new Error(`Kategori "${category.name}" (${category.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}) tidak sesuai dengan tipe transaksi (${data.type === 'income' ? 'Pemasukan' : 'Pengeluaran'})`)
  }
}

/**
 * Creates a transaction and automatically syncs account balance.
 */
export async function createTransaction(
  data: Omit<TransactionInterface, 'id' | 'created_at' | 'updated_at'>
): Promise<TransactionInterface> {
  await validateTransaction({
    account_id: data.account_id,
    category_id: data.category_id,
    amount: data.amount,
    type: data.type,
    description: data.description
  })

  const now = Date.now()
  const txData: Omit<TransactionInterface, 'id'> = {
    ...data,
    amount: Math.round(data.amount),
    description: data.description.trim(),
    created_at: now,
    updated_at: now
  }

  const id = await addToStore<Omit<TransactionInterface, 'id'>>(STORES.TRANSACTIONS, txData)
  const createdTx: TransactionInterface = { id, ...txData }

  // Update account balance (Income += amount, Expense -= amount)
  const balanceDelta = createdTx.type === 'income' ? createdTx.amount : -createdTx.amount
  await updateAccountBalance(createdTx.account_id, balanceDelta)

  triggerDataRefresh()

  return createdTx
}

/**
 * Updates an existing transaction and adjusts account balance diffs.
 */
export async function updateTransaction(
  id: number,
  data: Partial<Omit<TransactionInterface, 'id' | 'user_id' | 'created_at'>>
): Promise<TransactionInterface> {
  const existing = await findTransactionById(id)
  if (!existing) {
    throw new Error(`Transaksi dengan ID ${id} tidak ditemukan`)
  }

  const updatedTx: TransactionInterface = {
    ...existing,
    ...data,
    amount: data.amount !== undefined ? Math.round(data.amount) : existing.amount,
    description: data.description !== undefined ? data.description.trim() : existing.description,
    updated_at: Date.now()
  }

  await validateTransaction({
    account_id: updatedTx.account_id,
    category_id: updatedTx.category_id,
    amount: updatedTx.amount,
    type: updatedTx.type,
    description: updatedTx.description
  })

  // 1. Rollback old balance impact on old account
  const oldDelta = existing.type === 'income' ? -existing.amount : existing.amount
  await updateAccountBalance(existing.account_id, oldDelta)

  // 2. Update record
  await updateInStore<TransactionInterface>(STORES.TRANSACTIONS, updatedTx)

  // 3. Apply new balance impact on updated account
  const newDelta = updatedTx.type === 'income' ? updatedTx.amount : -updatedTx.amount
  await updateAccountBalance(updatedTx.account_id, newDelta)

  triggerDataRefresh()

  return updatedTx
}

/**
 * Deletes a transaction and rolls back its account balance.
 */
export async function deleteTransaction(id: number): Promise<void> {
  const existing = await findTransactionById(id)
  if (!existing) {
    throw new Error(`Transaksi dengan ID ${id} tidak ditemukan`)
  }

  // Rollback balance impact
  const rollbackDelta = existing.type === 'income' ? -existing.amount : existing.amount
  await updateAccountBalance(existing.account_id, rollbackDelta)

  await deleteFromStore(STORES.TRANSACTIONS, id)

  triggerDataRefresh()
}

/**
 * Finds a transaction by ID.
 */
export async function findTransactionById(id: number): Promise<TransactionInterface | null> {
  return await getByIdFromStore<TransactionInterface>(STORES.TRANSACTIONS, id)
}

/**
 * Gets transactions for a user with optional filter, search, and pagination.
 */
export async function getTransactions(
  userId: number,
  options: TransactionFilterOptions = {}
): Promise<TransactionInterface[]> {
  const range = IDBKeyRange.only(userId)
  let transactions = await getAllFromStore<TransactionInterface>(
    STORES.TRANSACTIONS,
    'user_id',
    range,
    'prev'
  )

  // Sort by transaction_date descending (newest first)
  transactions.sort((a, b) => b.transaction_date - a.transaction_date)

  // Filters
  if (options.accountId) {
    transactions = transactions.filter((t) => t.account_id === options.accountId)
  }
  if (options.categoryId) {
    const allCats = await getCategories(userId)
    const childIds = allCats
      .filter((c) => c.parent_id === options.categoryId)
      .map((c) => c.id!)
    const allowedIds = new Set<number>([options.categoryId, ...childIds])
    transactions = transactions.filter((t) => allowedIds.has(t.category_id))
  }
  if (options.type) {
    transactions = transactions.filter((t) => t.type === options.type)
  }
  if (options.startDate) {
    transactions = transactions.filter((t) => t.transaction_date >= options.startDate!)
  }
  if (options.endDate) {
    transactions = transactions.filter((t) => t.transaction_date <= options.endDate!)
  }
  if (options.minAmount !== undefined) {
    transactions = transactions.filter((t) => t.amount >= options.minAmount!)
  }
  if (options.maxAmount !== undefined) {
    transactions = transactions.filter((t) => t.amount <= options.maxAmount!)
  }
  if (options.search) {
    transactions = transactions.filter((t) =>
      compareKeyword(t.description, options.search!)
    )
  }

  // Pagination / Offset Limit
  if (options.offset !== undefined || options.limit !== undefined) {
    const start = options.offset ?? 0
    const end = options.limit ? start + options.limit : transactions.length
    return transactions.slice(start, end)
  }

  return transactions
}

/**
 * Counts total transactions matching filters.
 */
export async function countTransactions(
  userId: number,
  options: TransactionFilterOptions = {}
): Promise<number> {
  const items = await getTransactions(userId, { ...options, limit: undefined, offset: undefined })
  return items.length
}

// =============================================
// Report Aggregation
// =============================================

export interface SubcategoryExpenseData {
  categoryId: number
  categoryName: string
  categoryIcon: string
  categoryColor: string
  total: number
  percentage: number
}

export interface CategoryExpenseData {
  categoryId: number
  categoryName: string
  categoryIcon: string
  categoryColor: string
  total: number
  percentage: number
  subcategories?: SubcategoryExpenseData[]
}

export interface CashFlowPoint {
  label: string
  income: number
  expense: number
}

export interface ReportData {
  totalIncome: number
  totalExpense: number
  netBalance: number
  totalTransactionCount: number
  expenseByCategory: CategoryExpenseData[]
  incomeByCategory: CategoryExpenseData[]
  cashFlowTrend: CashFlowPoint[]
}

/**
 * Aggregates report data for a user within a date range.
 * Groups expenses by category (top 8 + "Lainnya"),
 * builds daily cash flow trend, and calculates totals.
 */
export async function getReportData(
  userId: number,
  startDate: number,
  endDate: number,
  options: { accountId?: number; categoryId?: number } = {}
): Promise<ReportData> {
  const transactions = await getTransactions(userId, {
    startDate,
    endDate,
    accountId: options.accountId,
    categoryId: options.categoryId
  })

  let totalIncome = 0
  let totalExpense = 0
  const expenseMap = new Map<number, number>()
  const incomeMap = new Map<number, number>()
  const dailyMap = new Map<string, { income: number; expense: number }>()

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount
      incomeMap.set(tx.category_id, (incomeMap.get(tx.category_id) ?? 0) + tx.amount)
    } else {
      totalExpense += tx.amount
      expenseMap.set(tx.category_id, (expenseMap.get(tx.category_id) ?? 0) + tx.amount)
    }

    // Daily cash flow grouping
    const dayKey = new Date(tx.transaction_date).toISOString().slice(0, 10)
    const existing = dailyMap.get(dayKey) ?? { income: 0, expense: 0 }
    if (tx.type === 'income') existing.income += tx.amount
    else existing.expense += tx.amount
    dailyMap.set(dayKey, existing)
  }

  // Build category expense breakdown with category info
  const allCategories = await getCategories(userId)
  const categoryLookup = new Map<number, CategoryInterface>(allCategories.map((c) => [c.id!, c]))

  const buildCategoryData = (
    catMap: Map<number, number>,
    total: number,
    maxVisible: number
  ): CategoryExpenseData[] => {
    // Map to group totals by parent/root category ID
    // rootId -> { total: number, subMap: Map<number, number> }
    const rootMap = new Map<number, { total: number; subMap: Map<number, number> }>()

    for (const [catId, amount] of catMap.entries()) {
      const cat = categoryLookup.get(catId)
      const rootId = cat?.parent_id ? cat.parent_id : catId

      let rootEntry = rootMap.get(rootId)
      if (!rootEntry) {
        rootEntry = { total: 0, subMap: new Map<number, number>() }
        rootMap.set(rootId, rootEntry)
      }
      rootEntry.total += amount
      rootEntry.subMap.set(catId, (rootEntry.subMap.get(catId) ?? 0) + amount)
    }

    const sorted: CategoryExpenseData[] = [...rootMap.entries()]
      .map(([rootId, { total: rootTotal, subMap }]) => {
        const rootCat = categoryLookup.get(rootId)

        // Build subcategories details
        const subcategories: SubcategoryExpenseData[] = [...subMap.entries()]
          .map(([subId, subAmount]) => {
            const subCat = categoryLookup.get(subId)
            const isDirect = subId === rootId
            return {
              categoryId: subId,
              categoryName: isDirect ? `${rootCat?.name ?? 'Umum'} (Langsung)` : (subCat?.name ?? 'Sub Kategori'),
              categoryIcon: subCat?.icon ?? rootCat?.icon ?? 'fa-circle-question',
              categoryColor: subCat?.color ?? rootCat?.color ?? '#64748b',
              total: subAmount,
              percentage: rootTotal > 0 ? Math.round((subAmount / rootTotal) * 100) : 0
            }
          })
          .sort((a, b) => b.total - a.total)

        return {
          categoryId: rootId,
          categoryName: rootCat?.name ?? 'Tidak Diketahui',
          categoryIcon: rootCat?.icon ?? 'fa-circle-question',
          categoryColor: rootCat?.color ?? '#64748b',
          total: rootTotal,
          percentage: total > 0 ? Math.round((rootTotal / total) * 100) : 0,
          subcategories
        }
      })
      .sort((a, b) => b.total - a.total)

    if (sorted.length <= maxVisible) return sorted

    const top: CategoryExpenseData[] = sorted.slice(0, maxVisible)
    const restTotal = sorted.slice(maxVisible).reduce((sum, item) => sum + item.total, 0)
    top.push({
      categoryId: -1,
      categoryName: 'Lainnya',
      categoryIcon: 'fa-ellipsis',
      categoryColor: '#94a3b8',
      total: restTotal,
      percentage: total > 0 ? Math.round((restTotal / total) * 100) : 0,
      subcategories: []
    })
    return top
  }

  const expenseByCategory = buildCategoryData(expenseMap, totalExpense, 8)
  const incomeByCategory = buildCategoryData(incomeMap, totalIncome, 8)

  // Build daily cash flow sorted by date
  const cashFlowTrend: CashFlowPoint[] = [...dailyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, data]) => {
      // dateKey is YYYY-MM-DD -> convert to DD/MM
      const parts = dateKey.split('-')
      const mm = parts[1] ?? '01'
      const dd = parts[2] ?? '01'
      return {
        label: `${dd}/${mm}`,
        income: data.income,
        expense: data.expense
      }
    })

  return {
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    totalTransactionCount: transactions.length,
    expenseByCategory,
    incomeByCategory,
    cashFlowTrend
  }
}

// =============================================
// Monthly Comparison Aggregation (Phase 2 Sprint 16)
// =============================================

export interface MonthlyComparisonData {
  currentMonthIncome: number
  previousMonthIncome: number
  incomeDiff: number
  incomeDiffPercentage: number
  currentMonthExpense: number
  previousMonthExpense: number
  expenseDiff: number
  expenseDiffPercentage: number
}

/**
 * Computes financial performance comparison between the current month and the previous month.
 */
export async function getMonthlyComparison(userId: number): Promise<MonthlyComparisonData> {
  const currentMonthStart = moment().startOf('month').valueOf()
  const currentMonthEnd = moment().endOf('month').valueOf()
  const previousMonthStart = moment().subtract(1, 'month').startOf('month').valueOf()
  const previousMonthEnd = moment().subtract(1, 'month').endOf('month').valueOf()

  const [currentTxs, previousTxs] = await Promise.all([
    getTransactions(userId, { startDate: currentMonthStart, endDate: currentMonthEnd }),
    getTransactions(userId, { startDate: previousMonthStart, endDate: previousMonthEnd })
  ])

  let currentMonthIncome = 0
  let currentMonthExpense = 0
  for (const tx of currentTxs) {
    if (tx.type === 'income') currentMonthIncome += tx.amount
    else if (tx.type === 'expense') currentMonthExpense += tx.amount
  }

  let previousMonthIncome = 0
  let previousMonthExpense = 0
  for (const tx of previousTxs) {
    if (tx.type === 'income') previousMonthIncome += tx.amount
    else if (tx.type === 'expense') previousMonthExpense += tx.amount
  }

  const incomeDiff = currentMonthIncome - previousMonthIncome
  const incomeDiffPercentage = previousMonthIncome === 0
    ? (currentMonthIncome > 0 ? 100 : 0)
    : Math.round((incomeDiff / previousMonthIncome) * 100)

  const expenseDiff = currentMonthExpense - previousMonthExpense
  const expenseDiffPercentage = previousMonthExpense === 0
    ? (currentMonthExpense > 0 ? 100 : 0)
    : Math.round((expenseDiff / previousMonthExpense) * 100)

  return {
    currentMonthIncome,
    previousMonthIncome,
    incomeDiff,
    incomeDiffPercentage,
    currentMonthExpense,
    previousMonthExpense,
    expenseDiff,
    expenseDiffPercentage
  }
}


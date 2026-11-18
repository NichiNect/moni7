import { STORES } from '@/config/database.config'
import type { TransferInterface, TransferType } from '@/models/transfer.model'
import {
  addToStore,
  updateInStore,
  deleteFromStore,
  getByIdFromStore,
  getAllFromStore
} from '@/helpers/indexed-db.helper'
import { findAccountById, updateAccountBalance } from './account.service'
import { findCategoryById, getCategories, createCategory } from './category.service'
import { createTransaction, deleteTransaction } from './transaction.service'
import { triggerDataRefresh } from '@/composables/useDataEvents'

export interface CreateTransferDTO {
  user_id: number
  transfer_type: TransferType
  from_account_id: number
  to_account_id?: number | null
  recipient_name?: string
  category_id?: number | null
  amount: number
  transfer_fee?: number
  transfer_date?: number
  description?: string
}

export interface UpdateTransferDTO {
  transfer_type?: TransferType
  from_account_id?: number
  to_account_id?: number | null
  recipient_name?: string
  category_id?: number | null
  amount?: number
  transfer_fee?: number
  transfer_date?: number
  description?: string
}

/**
 * Finds or automatically creates an expense category for 'Biaya Admin & Transfer'.
 */
export async function getOrCreateAdminFeeCategory(userId: number): Promise<number> {
  const expenseCategories = await getCategories(userId, 'expense')
  
  // Look for existing admin/fee category
  const found = expenseCategories.find((c) => {
    const n = c.name.toLowerCase()
    return n.includes('admin') || n.includes('biaya transfer') || n.includes('fee')
  })

  if (found && found.id) {
    return found.id
  }

  // Look for Tagihan parent category to attach to, or create as root category
  const tagihanParent = expenseCategories.find((c) => c.name.toLowerCase() === 'tagihan' && !c.parent_id)

  const created = await createCategory({
    user_id: userId,
    name: 'Biaya Admin & Transfer',
    type: 'expense',
    icon: 'fa-receipt',
    color: '#64748b',
    parent_id: tagihanParent?.id ?? null
  })

  return created.id!
}

/**
 * Validates transfer payload.
 */
async function validateTransfer(data: {
  transfer_type: TransferType
  from_account_id: number
  to_account_id?: number | null
  recipient_name?: string
  category_id?: number | null
  amount: number
  transfer_fee?: number
}) {
  if (data.amount <= 0) {
    throw new Error('Nominal transfer harus lebih besar dari 0')
  }

  if (data.transfer_fee !== undefined && data.transfer_fee < 0) {
    throw new Error('Biaya admin tidak boleh kurang dari 0')
  }

  const fromAcc = await findAccountById(data.from_account_id)
  if (!fromAcc) {
    throw new Error('Sumber dana asal tidak ditemukan')
  }

  if (data.transfer_type === 'internal') {
    if (!data.to_account_id) {
      throw new Error('Pilih sumber dana tujuan')
    }
    if (data.from_account_id === data.to_account_id) {
      throw new Error('Sumber dana asal dan tujuan tidak boleh sama')
    }
    const toAcc = await findAccountById(data.to_account_id)
    if (!toAcc) {
      throw new Error('Sumber dana tujuan tidak ditemukan')
    }
  } else {
    // External transfer
    if (!data.recipient_name || !data.recipient_name.trim()) {
      throw new Error('Nama / rekening penerima harus diisi')
    }
    if (!data.category_id) {
      throw new Error('Pilih kategori pengeluaran untuk transfer ke orang lain')
    }
    const cat = await findCategoryById(data.category_id)
    if (!cat) {
      throw new Error('Kategori pengeluaran tidak ditemukan')
    }
    if (cat.type !== 'expense') {
      throw new Error('Kategori untuk transfer ke orang lain harus berupa kategori Pengeluaran')
    }
  }
}

/**
 * Creates a new transfer (Internal or External) and updates balances.
 */
export async function createTransfer(data: CreateTransferDTO): Promise<TransferInterface> {
  const amount = Math.round(data.amount)
  const fee = Math.round(data.transfer_fee || 0)
  const transferDate = data.transfer_date || Date.now()
  const desc = (data.description || '').trim()

  await validateTransfer({
    transfer_type: data.transfer_type,
    from_account_id: data.from_account_id,
    to_account_id: data.to_account_id,
    recipient_name: data.recipient_name,
    category_id: data.category_id,
    amount,
    transfer_fee: fee
  })

  let feeTransactionId: number | null = null
  let expenseTransactionId: number | null = null

  if (data.transfer_type === 'internal') {
    // 1. Internal transfer: Deduct from_account, add to_account
    await updateAccountBalance(data.from_account_id, -amount)
    await updateAccountBalance(data.to_account_id!, amount)

    // 2. If fee > 0, record fee transaction (which auto-deducts fee from from_account)
    if (fee > 0) {
      const fromAcc = await findAccountById(data.from_account_id)
      const toAcc = await findAccountById(data.to_account_id!)
      const feeCatId = await getOrCreateAdminFeeCategory(data.user_id)

      const feeTx = await createTransaction({
        user_id: data.user_id,
        account_id: data.from_account_id,
        category_id: feeCatId,
        type: 'expense',
        amount: fee,
        description: `Biaya Admin Transfer: ${fromAcc?.name || 'Dompet'} → ${toAcc?.name || 'Dompet'}`,
        transaction_date: transferDate
      })
      feeTransactionId = feeTx.id ?? null
    }
  } else {
    // External transfer
    // 1. Create primary expense transaction (auto-deducts amount from from_account)
    const recipient = data.recipient_name!.trim()
    const primaryDesc = `Transfer ke ${recipient}${desc ? ` - ${desc}` : ''}`

    const expenseTx = await createTransaction({
      user_id: data.user_id,
      account_id: data.from_account_id,
      category_id: data.category_id!,
      type: 'expense',
      amount,
      description: primaryDesc,
      transaction_date: transferDate
    })
    expenseTransactionId = expenseTx.id ?? null

    // 2. If fee > 0, record fee transaction (auto-deducts fee from from_account)
    if (fee > 0) {
      const feeCatId = await getOrCreateAdminFeeCategory(data.user_id)
      const feeTx = await createTransaction({
        user_id: data.user_id,
        account_id: data.from_account_id,
        category_id: feeCatId,
        type: 'expense',
        amount: fee,
        description: `Biaya Admin Transfer ke ${recipient}`,
        transaction_date: transferDate
      })
      feeTransactionId = feeTx.id ?? null
    }
  }

  const now = Date.now()
  const transferRecord: Omit<TransferInterface, 'id'> = {
    user_id: data.user_id,
    transfer_type: data.transfer_type,
    from_account_id: data.from_account_id,
    to_account_id: data.transfer_type === 'internal' ? data.to_account_id! : null,
    recipient_name: data.transfer_type === 'external' ? data.recipient_name!.trim() : undefined,
    category_id: data.transfer_type === 'external' ? data.category_id! : null,
    amount,
    transfer_fee: fee,
    fee_transaction_id: feeTransactionId,
    expense_transaction_id: expenseTransactionId,
    transfer_date: transferDate,
    description: desc,
    created_at: now,
    updated_at: now
  }

  const id = await addToStore<Omit<TransferInterface, 'id'>>(STORES.TRANSFERS, transferRecord)
  const created: TransferInterface = { id, ...transferRecord }

  triggerDataRefresh()
  return created
}

/**
 * Reverts previous balance changes and linked transactions of an existing transfer.
 */
async function revertTransferEffects(existing: TransferInterface): Promise<void> {
  if (existing.transfer_type === 'internal') {
    // Revert internal transfer balances
    await updateAccountBalance(existing.from_account_id, existing.amount)
    if (existing.to_account_id) {
      await updateAccountBalance(existing.to_account_id, -existing.amount)
    }
    // Delete fee transaction if exists (it will automatically refund fee to from_account)
    if (existing.fee_transaction_id) {
      try {
        await deleteTransaction(existing.fee_transaction_id)
      } catch (e) {
        console.warn('Failed to delete old fee transaction during update:', e)
      }
    }
  } else {
    // External transfer: delete primary expense and fee transactions (they auto-refund from_account)
    if (existing.expense_transaction_id) {
      try {
        await deleteTransaction(existing.expense_transaction_id)
      } catch (e) {
        console.warn('Failed to delete old expense transaction during update:', e)
      }
    }
    if (existing.fee_transaction_id) {
      try {
        await deleteTransaction(existing.fee_transaction_id)
      } catch (e) {
        console.warn('Failed to delete old fee transaction during update:', e)
      }
    }
  }
}

/**
 * Updates an existing transfer and safely adjusts balances & transactions.
 */
export async function updateTransfer(
  id: number,
  data: UpdateTransferDTO
): Promise<TransferInterface> {
  const existing = await findTransferById(id)
  if (!existing) {
    throw new Error(`Transfer dengan ID ${id} tidak ditemukan`)
  }

  const transferType = data.transfer_type || existing.transfer_type
  const fromAccountId = data.from_account_id || existing.from_account_id
  const toAccountId = data.to_account_id !== undefined ? data.to_account_id : existing.to_account_id
  const recipientName = data.recipient_name !== undefined ? data.recipient_name : existing.recipient_name
  const categoryId = data.category_id !== undefined ? data.category_id : existing.category_id
  const amount = data.amount !== undefined ? Math.round(data.amount) : existing.amount
  const fee = data.transfer_fee !== undefined ? Math.round(data.transfer_fee) : existing.transfer_fee
  const transferDate = data.transfer_date !== undefined ? data.transfer_date : existing.transfer_date
  const description = data.description !== undefined ? data.description.trim() : existing.description

  await validateTransfer({
    transfer_type: transferType,
    from_account_id: fromAccountId,
    to_account_id: toAccountId,
    recipient_name: recipientName,
    category_id: categoryId,
    amount,
    transfer_fee: fee
  })

  // 1. Revert old transfer effects
  await revertTransferEffects(existing)

  // 2. Re-apply new effects
  let newFeeTransactionId: number | null = null
  let newExpenseTransactionId: number | null = null

  if (transferType === 'internal') {
    await updateAccountBalance(fromAccountId, -amount)
    await updateAccountBalance(toAccountId!, amount)

    if (fee > 0) {
      const fromAcc = await findAccountById(fromAccountId)
      const toAcc = await findAccountById(toAccountId!)
      const feeCatId = await getOrCreateAdminFeeCategory(existing.user_id)

      const feeTx = await createTransaction({
        user_id: existing.user_id,
        account_id: fromAccountId,
        category_id: feeCatId,
        type: 'expense',
        amount: fee,
        description: `Biaya Admin Transfer: ${fromAcc?.name || 'Dompet'} → ${toAcc?.name || 'Dompet'}`,
        transaction_date: transferDate
      })
      newFeeTransactionId = feeTx.id ?? null
    }
  } else {
    // External
    const recipient = recipientName!.trim()
    const primaryDesc = `Transfer ke ${recipient}${description ? ` - ${description}` : ''}`

    const expenseTx = await createTransaction({
      user_id: existing.user_id,
      account_id: fromAccountId,
      category_id: categoryId!,
      type: 'expense',
      amount,
      description: primaryDesc,
      transaction_date: transferDate
    })
    newExpenseTransactionId = expenseTx.id ?? null

    if (fee > 0) {
      const feeCatId = await getOrCreateAdminFeeCategory(existing.user_id)
      const feeTx = await createTransaction({
        user_id: existing.user_id,
        account_id: fromAccountId,
        category_id: feeCatId,
        type: 'expense',
        amount: fee,
        description: `Biaya Admin Transfer ke ${recipient}`,
        transaction_date: transferDate
      })
      newFeeTransactionId = feeTx.id ?? null
    }
  }

  const updated: TransferInterface = {
    ...existing,
    transfer_type: transferType,
    from_account_id: fromAccountId,
    to_account_id: transferType === 'internal' ? toAccountId : null,
    recipient_name: transferType === 'external' ? recipientName?.trim() : undefined,
    category_id: transferType === 'external' ? categoryId : null,
    amount,
    transfer_fee: fee,
    fee_transaction_id: newFeeTransactionId,
    expense_transaction_id: newExpenseTransactionId,
    transfer_date: transferDate,
    description,
    updated_at: Date.now()
  }

  await updateInStore<TransferInterface>(STORES.TRANSFERS, updated)
  triggerDataRefresh()
  return updated
}

/**
 * Deletes a transfer and reverts balances and linked transactions.
 */
export async function deleteTransfer(id: number): Promise<void> {
  const existing = await findTransferById(id)
  if (!existing) {
    throw new Error(`Transfer dengan ID ${id} tidak ditemukan`)
  }

  await revertTransferEffects(existing)
  await deleteFromStore(STORES.TRANSFERS, id)

  triggerDataRefresh()
}

/**
 * Finds a transfer by ID.
 */
export async function findTransferById(id: number): Promise<TransferInterface | null> {
  return await getByIdFromStore<TransferInterface>(STORES.TRANSFERS, id)
}

/**
 * Gets all transfers belonging to a user, sorted descending by transfer date.
 */
export async function getTransfers(
  userId: number,
  options?: { accountId?: number; limit?: number; offset?: number }
): Promise<TransferInterface[]> {
  const range = IDBKeyRange.only(userId)
  const transfers = await getAllFromStore<TransferInterface>(STORES.TRANSFERS, 'user_id', range)

  let filtered = transfers
  if (options?.accountId) {
    filtered = filtered.filter(
      (t) => t.from_account_id === options.accountId || t.to_account_id === options.accountId
    )
  }

  // Sort by transfer_date descending (newest first)
  filtered.sort((a, b) => b.transfer_date - a.transfer_date)

  if (options?.offset !== undefined || options?.limit !== undefined) {
    const start = options.offset || 0
    const end = options.limit !== undefined ? start + options.limit : undefined
    filtered = filtered.slice(start, end)
  }

  return filtered
}

export interface TransferReportSummary {
  totalInternalAmount: number
  totalExternalAmount: number
  totalFeeAmount: number
  internalCount: number
  externalCount: number
  totalCount: number
}

/**
 * Calculates aggregated transfer statistics for the reports page.
 */
export async function getTransferReportSummary(
  userId: number,
  startDate?: number,
  endDate?: number,
  accountId?: number
): Promise<TransferReportSummary> {
  const transfers = await getTransfers(userId, { accountId })

  let totalInternal = 0
  let totalExternal = 0
  let totalFee = 0
  let internalCount = 0
  let externalCount = 0

  for (const t of transfers) {
    if (startDate && t.transfer_date < startDate) continue
    if (endDate && t.transfer_date > endDate) continue

    if (t.transfer_type === 'internal') {
      totalInternal += t.amount
      internalCount++
    } else {
      totalExternal += t.amount
      externalCount++
    }

    totalFee += t.transfer_fee || 0
  }

  return {
    totalInternalAmount: totalInternal,
    totalExternalAmount: totalExternal,
    totalFeeAmount: totalFee,
    internalCount,
    externalCount,
    totalCount: internalCount + externalCount
  }
}


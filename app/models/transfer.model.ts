import { STORES } from '@/config/database.config'

export type TransferType = 'internal' | 'external'

export interface TransferInterface {
  id?: number
  user_id: number
  transfer_type: TransferType
  from_account_id: number
  to_account_id?: number | null // Used for internal transfer
  recipient_name?: string // Used for external transfer
  category_id?: number | null // Used for external transfer (linked expense category)
  amount: number
  transfer_fee: number
  fee_transaction_id?: number | null // ID of linked expense transaction for transfer fee
  expense_transaction_id?: number | null // ID of linked primary expense transaction for external transfer
  transfer_date: number
  description: string
  created_at: number
  updated_at: number
}

export const TRANSFER_STORE_META = {
  storeName: STORES.TRANSFERS,
  keyPath: 'id',
  autoIncrement: true,
  indexes: [
    { name: 'user_id', keyPath: 'user_id', options: { unique: false } },
    { name: 'from_account_id', keyPath: 'from_account_id', options: { unique: false } },
    { name: 'to_account_id', keyPath: 'to_account_id', options: { unique: false } },
    { name: 'transfer_date', keyPath: 'transfer_date', options: { unique: false } }
  ]
} as const

